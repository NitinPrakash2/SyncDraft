import { query } from '../db.js';

export function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    roleTitle: row.role_title,
    avatarColor: row.avatar_color,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

/**
 * Hydrate an array of document rows with collaborators, attachments, and computed accessRole.
 */
export async function hydrateDocuments(docRows, currentUserId) {
  if (!docRows.length) return [];

  const docIds = docRows.map((d) => d.id);
  const placeholders = docIds.map((_, i) => `$${i + 1}`).join(', ');

  const collabResult = await query(
    `
    SELECT
      dc.document_id,
      dc.role,
      dc.added_at,
      u.id AS user_id,
      u.name AS user_name,
      u.email AS user_email,
      u.role_title AS user_role_title,
      u.avatar_color AS user_avatar_color
    FROM document_collaborators dc
    JOIN users u ON u.id = dc.user_id
    WHERE dc.document_id IN (${placeholders})
    ORDER BY dc.added_at ASC
    `,
    docIds
  );

  const attachmentResult = await query(
    `
    SELECT id, document_id, original_name, stored_name, mime_type, size, uploaded_by, uploaded_at
    FROM document_attachments
    WHERE document_id IN (${placeholders})
    ORDER BY uploaded_at DESC
    `,
    docIds
  );

  const collabsByDoc = new Map();
  for (const row of collabResult.rows) {
    const list = collabsByDoc.get(row.document_id) || [];
    list.push({
      user: {
        id: row.user_id,
        name: row.user_name,
        email: row.user_email,
        roleTitle: row.user_role_title,
        avatarColor: row.user_avatar_color,
      },
      role: row.role,
      addedAt: row.added_at,
    });
    collabsByDoc.set(row.document_id, list);
  }

  const attachmentsByDoc = new Map();
  for (const row of attachmentResult.rows) {
    const list = attachmentsByDoc.get(row.document_id) || [];
    list.push({
      id: row.id,
      originalName: row.original_name,
      storedName: row.stored_name,
      mimeType: row.mime_type,
      size: row.size,
      uploadedBy: row.uploaded_by,
      uploadedAt: row.uploaded_at,
    });
    attachmentsByDoc.set(row.document_id, list);
  }

  return docRows.map((row) => {
    const collaborators = collabsByDoc.get(row.id) || [];
    const attachments = (attachmentsByDoc.get(row.id) || []).map(
      ({ storedName: _omit, ...publicAtt }) => publicAtt
    );

    let accessRole = null;
    if (row.owner_id === currentUserId) {
      accessRole = 'owner';
    } else {
      const match = collaborators.find((c) => c.user.id === currentUserId);
      accessRole = match ? match.role : null;
    }

    return {
      id: row.id,
      title: row.title,
      content: row.content,
      owner: {
        id: row.owner_id,
        name: row.owner_name,
        email: row.owner_email,
        roleTitle: row.owner_role_title,
        avatarColor: row.owner_avatar_color,
      },
      collaborators,
      attachments,
      wordCount: row.word_count || 0,
      sourceFileName: row.source_file_name || null,
      lastEditedBy: row.editor_id
        ? {
            id: row.editor_id,
            name: row.editor_name,
            email: row.editor_email,
          }
        : null,
      accessRole,
      isOwner: accessRole === 'owner',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export const DOCUMENT_SELECT_SQL = `
  SELECT
    d.id,
    d.title,
    d.content,
    d.owner_id,
    d.word_count,
    d.source_file_name,
    d.last_edited_by,
    d.created_at,
    d.updated_at,
    o.name AS owner_name,
    o.email AS owner_email,
    o.role_title AS owner_role_title,
    o.avatar_color AS owner_avatar_color,
    e.id AS editor_id,
    e.name AS editor_name,
    e.email AS editor_email
  FROM documents d
  JOIN users o ON o.id = d.owner_id
  LEFT JOIN users e ON e.id = d.last_edited_by
`;

export async function getDocumentById(docId, currentUserId) {
  const res = await query(`${DOCUMENT_SELECT_SQL} WHERE d.id = $1`, [docId]);
  if (!res.rows.length) return null;
  const [hydrated] = await hydrateDocuments(res.rows, currentUserId);
  return hydrated;
}
