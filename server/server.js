import { config } from './src/config.js';
import { initSchema, closePool } from './src/db.js';
import { createApp } from './src/app.js';
import { seedDatabase } from './src/seed.js';

async function start() {
  await initSchema();
  console.log('[SyncDraft] Connected to Neon Postgres and verified schema');

  if (config.autoSeed) {
    const seedResult = await seedDatabase();
    if (seedResult.seeded) {
      console.log('[SyncDraft] Seeded demo accounts and sample documents');
    }
  }

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[SyncDraft] API server listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[SyncDraft] Failed to start server:', err);
  process.exit(1);
});
