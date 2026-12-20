import multer from 'multer';
import { ZodError } from 'zod';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const message = err.errors
      .map((issue) => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
      .join('; ');
    return res.status(400).json({ error: message || 'Validation error' });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File is too large. Maximum allowed size is 5 MB.' });
    }
    return res.status(400).json({ error: err.message });
  }

  // PostgreSQL invalid UUID syntax
  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Invalid resource identifier.' });
  }

  // PostgreSQL unique violation
  if (err.code === '23505') {
    return res.status(409).json({ error: 'A record with that unique value already exists.' });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[SyncDraft API Error]', err);
  }

  return res.status(statusCode).json({
    error: statusCode >= 500 ? 'An unexpected server error occurred.' : err.message,
  });
}
