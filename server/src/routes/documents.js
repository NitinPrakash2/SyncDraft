import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { query } from '../db.js';
import {
  DOCUMENT_SELECT_SQL,
  getDocumentById,
  hydrateDocuments,
} from '../db/queries.js';
import { requireAuth } from '../middleware/auth.js';
import { config } from '../config.js';
import { sanitizeDocumentHtml, countWordsFromHtml } from '../utils/sanitize.js';
import {
  ATTACHMENT_SUPPORTED_EXTENSIONS,
  parseImportedFile,
} from '../utils/fileParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

fs.mkdirSync(uploadsDir, { recursive: true });

const router = Router();
router.use(requireAuth);

const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadSizeBytes },
});

const attachmentStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const attachmentUpload = multer({
  storage: attachmentStorage,
  limits: { fileSize: config.maxUploadSizeBytes },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ATTACHMENT_SUPPORTED_EXTENSIONS.includes(ext)) {
      const err = new Error(
        `Unsupported attachment type "${ext || 'unknown'}". Allowed: ${ATTACHMENT_SUPPORTED_EXTENSIONS.join(', ')}`
      );
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

const createDocSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().max(8000000).optional(),
});

const updateDocSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(200).optional(),
  content: z.string().max(8000000).optional(),
});

const shareSchema = z.object({
  email: z.string().trim().email('Please enter a valid collaborator email').toLowerCase(),
  role: z.enum(['editor', 'viewer']).default('editor'),
});

const updateRoleSchema = z.object({
  role: z.enum(['editor', 'viewer']),
});

async function loadAuthorizedDocument(docId, userId, allowedRoles) {
  const doc = await getDocumentById(docId, userId);
  if (!doc) {
    const err = new Error('Document not found.');
    err.statusCode = 404;
    throw err;
  }
  if (!doc.accessRole || (allowedRoles && !allowedRoles.includes(doc.accessRole))) {
    const err = new Error('You do not have permission to perform this action.');
    err.statusCode = 403;
    throw err;
  }
  return doc;
}

// List documents accessible to the authenticated user
router.get('/', async (req, res, next) => {
  try {
    const filter = req.query.filter || 'all';
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const userId = req.user.id;

    const params = [userId];
    let whereClause;

    if (filter === 'owned') {
      whereClause = `d.owner_id = $1`;
    } else if (filter === 'shared') {
      whereClause = `d.id IN (
        SELECT dc.document_id FROM document_collaborators dc
        WHERE dc.user_id = $1
      )`;
    } else {
      whereClause = `(
        d.owner_id = $1 OR d.id IN (
          SELECT dc.document_id FROM document_collaborators dc
          WHERE dc.user_id = $1
        )
      )`;
    }

    if (search) {
      params.push(`%${search}%`);
      whereClause = `${whereClause} AND d.title ILIKE $${params.length}`;
    }

    const result = await query(
      `${DOCUMENT_SELECT_SQL} WHERE ${whereClause} ORDER BY d.updated_at DESC`,
      params
    );

    const documents = await hydrateDocuments(result.rows, userId);
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

// Create a new document
router.post('/', async (req, res, next) => {
  try {
    const data = createDocSchema.parse(req.body || {});
    const content = sanitizeDocumentHtml(data.content || '<p></p>');
    const wordCount = countWordsFromHtml(content);
    const id = crypto.randomUUID();

    await query(
      `INSERT INTO documents (id, title, content, owner_id, word_count, last_edited_by)
       VALUES ($1, $2, $3, $4, $5, $4)`,
      [id, data.title || 'Untitled Document', content, req.user.id, wordCount]
    );

    const document = await getDocumentById(id, req.user.id);
    res.status(201).json({ document });
  } catch (err) {
    next(err);
  }
});

// Import a .txt, .md, or .docx file as a new editable document
router.post('/import', importUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'Please choose a file to import (.txt, .md, or .docx).',
      });
    }

    const parsed = await parseImportedFile(req.file);
    const wordCount = countWordsFromHtml(parsed.content);
    const id = crypto.randomUUID();

    await query(
      `INSERT INTO documents (id, title, content, owner_id, word_count, source_file_name, last_edited_by)
       VALUES ($1, $2, $3, $4, $5, $6, $4)`,
      [id, parsed.title, parsed.content, req.user.id, wordCount, parsed.sourceFileName]
    );

    const document = await getDocumentById(id, req.user.id);
    res.status(201).json({ document });
  } catch (err) {
    next(err);
  }
});

// Get a single document
router.get('/:id', async (req, res, next) => {
  try {
    const document = await loadAuthorizedDocument(req.params.id, req.user.id, [
      'owner',
      'editor',
      'viewer',
    ]);
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

// Update document title and/or content (owner or editor)
router.put('/:id', async (req, res, next) => {
  try {
    const existing = await loadAuthorizedDocument(req.params.id, req.user.id, [
      'owner',
      'editor',
    ]);
    const data = updateDocSchema.parse(req.body || {});

    const nextTitle = typeof data.title === 'string' ? data.title : existing.title;
    const nextContent =
      typeof data.content === 'string'
        ? sanitizeDocumentHtml(data.content)
        : existing.content;
    const nextWordCount = countWordsFromHtml(nextContent);

    await query(
      `UPDATE documents
       SET title = $1, content = $2, word_count = $3, last_edited_by = $4, updated_at = NOW()
       WHERE id = $5`,
      [nextTitle, nextContent, nextWordCount, req.user.id, existing.id]
    );

    const document = await getDocumentById(existing.id, req.user.id);
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

// Delete a document (owner only)
router.delete('/:id', async (req, res, next) => {
  try {
    const existing = await loadAuthorizedDocument(req.params.id, req.user.id, ['owner']);

    const attResult = await query(
      `SELECT stored_name FROM document_attachments WHERE document_id = $1`,
      [existing.id]
    );
    for (const row of attResult.rows) {
      const filePath = path.join(uploadsDir, path.basename(row.stored_name));
      fs.unlink(filePath, () => {});
    }

    await query(`DELETE FROM documents WHERE id = $1`, [existing.id]);
    res.json({ message: 'Document deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

// Share document with another user (owner only)
router.post('/:id/share', async (req, res, next) => {
  try {
    const existing = await loadAuthorizedDocument(req.params.id, req.user.id, ['owner']);
    const data = shareSchema.parse(req.body);

    const userResult = await query(`SELECT id FROM users WHERE email = $1`, [data.email]);
    if (!userResult.rows.length) {
      return res.status(404).json({
        error: `No SyncDraft account found for "${data.email}". Ask them to sign up or choose a teammate below.`,
      });
    }

    const targetUserId = userResult.rows[0].id;
    if (targetUserId === existing.owner.id) {
      return res.status(400).json({ error: 'You are already the owner of this document.' });
    }

    await query(
      `INSERT INTO document_collaborators (document_id, user_id, role, added_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (document_id, user_id)
       DO UPDATE SET role = EXCLUDED.role`,
      [existing.id, targetUserId, data.role]
    );

    const document = await getDocumentById(existing.id, req.user.id);
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

// Update collaborator role (owner only)
router.patch('/:id/share/:userId', async (req, res, next) => {
  try {
    const existing = await loadAuthorizedDocument(req.params.id, req.user.id, ['owner']);
    const data = updateRoleSchema.parse(req.body);

    const updated = await query(
      `UPDATE document_collaborators
       SET role = $1
       WHERE document_id = $2 AND user_id = $3
       RETURNING user_id`,
      [data.role, existing.id, req.params.userId]
    );

    if (!updated.rows.length) {
      return res.status(404).json({ error: 'Collaborator not found on this document.' });
    }

    const document = await getDocumentById(existing.id, req.user.id);
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

// Revoke collaborator access (owner only)
router.delete('/:id/share/:userId', async (req, res, next) => {
  try {
    const existing = await loadAuthorizedDocument(req.params.id, req.user.id, ['owner']);

    const deleted = await query(
      `DELETE FROM document_collaborators
       WHERE document_id = $1 AND user_id = $2
       RETURNING user_id`,
      [existing.id, req.params.userId]
    );

    if (!deleted.rows.length) {
      return res.status(404).json({ error: 'Collaborator not found on this document.' });
    }

    const document = await getDocumentById(existing.id, req.user.id);
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

// Upload attachment to a document (owner or editor)
router.post(
  '/:id/attachments',
  attachmentUpload.single('file'),
  async (req, res, next) => {
    try {
      const existing = await loadAuthorizedDocument(req.params.id, req.user.id, [
        'owner',
        'editor',
      ]);

      if (!req.file) {
        return res.status(400).json({ error: 'Please select a file to attach.' });
      }

      const id = crypto.randomUUID();
      await query(
        `INSERT INTO document_attachments (id, document_id, original_name, stored_name, mime_type, size, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          id,
          existing.id,
          req.file.originalname,
          req.file.filename,
          req.file.mimetype || 'application/octet-stream',
          req.file.size,
          req.user.id,
        ]
      );

      const document = await getDocumentById(existing.id, req.user.id);
      res.status(201).json({ document });
    } catch (err) {
      if (req.file?.path) {
        fs.unlink(req.file.path, () => {});
      }
      next(err);
    }
  }
);

// Download attachment (owner, editor, or viewer)
router.get('/:id/attachments/:attachmentId', async (req, res, next) => {
  try {
    const existing = await loadAuthorizedDocument(req.params.id, req.user.id, [
      'owner',
      'editor',
      'viewer',
    ]);

    const attResult = await query(
      `SELECT original_name, stored_name
       FROM document_attachments
       WHERE id = $1 AND document_id = $2`,
      [req.params.attachmentId, existing.id]
    );

    if (!attResult.rows.length) {
      return res.status(404).json({ error: 'Attachment not found.' });
    }

    const attachment = attResult.rows[0];
    const filePath = path.join(uploadsDir, path.basename(attachment.stored_name));
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Attachment file is missing on server.' });
    }

    res.download(filePath, attachment.original_name);
  } catch (err) {
    next(err);
  }
});

// Delete attachment (owner or editor)
router.delete('/:id/attachments/:attachmentId', async (req, res, next) => {
  try {
    const existing = await loadAuthorizedDocument(req.params.id, req.user.id, [
      'owner',
      'editor',
    ]);

    const attResult = await query(
      `DELETE FROM document_attachments
       WHERE id = $1 AND document_id = $2
       RETURNING stored_name`,
      [req.params.attachmentId, existing.id]
    );

    if (!attResult.rows.length) {
      return res.status(404).json({ error: 'Attachment not found.' });
    }

    const filePath = path.join(uploadsDir, path.basename(attResult.rows[0].stored_name));
    fs.unlink(filePath, () => {});

    const document = await getDocumentById(existing.id, req.user.id);
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

export default router;
