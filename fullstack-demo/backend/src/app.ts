import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { apiRoutes } from './routes/api.ts';
import { handleError } from './middleware/errors.ts';

export function createApp(db: DatabaseSync, fault?: string) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use('/api', apiRoutes(db, fault));
  app.use(express.static(fileURLToPath(new URL('../../frontend/dist/', import.meta.url))));
  app.use(handleError);
  return app;
}
