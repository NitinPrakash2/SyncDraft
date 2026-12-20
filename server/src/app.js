import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';
import { query } from './db.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.clientUrls.includes('*') || config.clientUrls.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'syncdraft-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/stats', async (_req, res, next) => {
    try {
      const [usersRes, docsRes, sharesRes, attRes] = await Promise.all([
        query(`SELECT COUNT(*)::int AS count FROM users`),
        query(`SELECT COUNT(*)::int AS count FROM documents`),
        query(`SELECT COUNT(*)::int AS count FROM document_collaborators`),
        query(`SELECT COUNT(*)::int AS count FROM document_attachments`),
      ]);
      res.json({
        users: usersRes.rows[0]?.count ?? 0,
        documents: docsRes.rows[0]?.count ?? 0,
        collaborations: sharesRes.rows[0]?.count ?? 0,
        attachments: attRes.rows[0]?.count ?? 0,
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/documents', documentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
