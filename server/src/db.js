import pg from 'pg';
import { config } from './config.js';

const { Pool } = pg;

let pool = null;

export function getPool() {
  if (pool) return pool;
  if (!config.databaseUrl) {
    throw new Error(
      'DATABASE_URL is not set. Add your Neon Postgres connection string to server/.env'
    );
  }
  pool = new Pool({
    connectionString: config.databaseUrl,
    ssl: config.pgSsl,
    max: 10,
    idleTimeoutMillis: 30000,
  });
  return pool;
}

/**
 * Allows automated tests to inject an in-memory pg-mem pool without needing Neon.
 */
export function setPool(customPool) {
  pool = customPool;
}

export function query(text, params = []) {
  return getPool().query(text, params);
}

export async function initSchema() {
  await query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role_title TEXT NOT NULL DEFAULT 'Team Member',
      avatar_color TEXT NOT NULL DEFAULT '#4F46E5',
      is_demo BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS documents (
      id UUID PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'Untitled Document',
      content TEXT NOT NULL DEFAULT '<p></p>',
      owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      word_count INTEGER NOT NULL DEFAULT 0,
      source_file_name TEXT,
      last_edited_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS document_collaborators (
      document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('editor', 'viewer')),
      added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (document_id, user_id)
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS document_attachments (
      id UUID PRIMARY KEY,
      document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
      uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await query(`CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_documents_updated ON documents(updated_at DESC);`);
  await query(
    `CREATE INDEX IF NOT EXISTS idx_collab_user ON document_collaborators(user_id);`
  );
  await query(
    `CREATE INDEX IF NOT EXISTS idx_attachments_doc ON document_attachments(document_id);`
  );
}

export async function closePool() {
  if (pool && typeof pool.end === 'function') {
    await pool.end();
  }
  pool = null;
}
