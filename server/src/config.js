import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const clientUrlRaw = process.env.CLIENT_URL || 'http://localhost:5173';
const databaseUrl = process.env.DATABASE_URL || '';

function resolvePgSsl() {
  if (process.env.PG_SSL === 'true') return { rejectUnauthorized: false };
  if (process.env.PG_SSL === 'false') return false;
  if (!databaseUrl) return false;
  const isLocal =
    databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1');
  return isLocal ? false : { rejectUnauthorized: false };
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl,
  pgSsl: resolvePgSsl(),
  jwtSecret: process.env.JWT_SECRET || 'syncdraft-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls: clientUrlRaw
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  autoSeed: process.env.AUTO_SEED !== 'false',
  maxUploadSizeBytes: 5 * 1024 * 1024, // 5 MB
};
