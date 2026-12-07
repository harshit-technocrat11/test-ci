import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { openDatabase } from './db/database.ts';

const defaultDatabase = fileURLToPath(new URL('../../weekender.sqlite', import.meta.url));
const db = openDatabase(process.env.DEMO_DB ?? defaultDatabase);
const port = Number(process.env.PORT ?? 3000);
createApp(db, process.env.DEMO_FAULT).listen(port, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`Weekender is listening on port ${port}`);
});
