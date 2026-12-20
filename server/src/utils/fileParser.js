import path from 'node:path';
import mammoth from 'mammoth';
import { marked } from 'marked';
import { sanitizeDocumentHtml } from './sanitize.js';

export const IMPORT_SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx'];

export const ATTACHMENT_SUPPORTED_EXTENSIONS = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.txt',
  '.md',
  '.docx',
];

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainTextToHtml(text) {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '<p></p>';
  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('\n');
}

export function deriveTitleFromFilename(filename) {
  const base = path.basename(filename || 'Imported Document', path.extname(filename || ''));
  return base.replace(/[-_]+/g, ' ').trim() || 'Imported Document';
}

export async function parseImportedFile(file) {
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (!IMPORT_SUPPORTED_EXTENSIONS.includes(ext)) {
    const err = new Error(
      `Unsupported file type "${ext || 'unknown'}". Supported import formats: .txt, .md, .docx`
    );
    err.statusCode = 400;
    throw err;
  }

  let html = '<p></p>';

  if (ext === '.txt') {
    const rawText = file.buffer.toString('utf8');
    html = plainTextToHtml(rawText);
  } else if (ext === '.md') {
    const rawMarkdown = file.buffer.toString('utf8');
    html = await marked.parse(rawMarkdown, { breaks: true, gfm: true });
  } else if (ext === '.docx') {
    const result = await mammoth.convertToHtml({ buffer: file.buffer });
    html = result.value || '<p></p>';
  }

  return {
    title: deriveTitleFromFilename(file.originalname),
    content: sanitizeDocumentHtml(html),
    sourceFileName: file.originalname,
  };
}
