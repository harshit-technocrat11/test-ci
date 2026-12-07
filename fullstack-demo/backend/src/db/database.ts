import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes } from 'node:crypto';

export function openDatabase(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, venue TEXT NOT NULL,
      starts_at TEXT NOT NULL, description TEXT NOT NULL, price_cents INTEGER NOT NULL, capacity INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      event_id INTEGER NOT NULL REFERENCES events(id), quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 4),
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS bookings_event_status ON bookings(event_id, status);
    CREATE INDEX IF NOT EXISTS bookings_user ON bookings(user_id);
  `);

  const seed = db.prepare('INSERT OR IGNORE INTO events VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const date = (days: number, time: string) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10) + 'T' + time;
  const events = [
    [1, 'Afterdark Sessions', 'Music', 'The Foundry, Bengaluru', date(10, '19:30'),
      'A night of live sets, deep grooves, and a dance floor that keeps moving.', 89900, 48],
    [2, 'Clay & Coffee', 'Workshops', 'Studio Terracotta, Bengaluru', date(11, '11:00'),
      'Shape and glaze a piece of your own at a beginner-friendly ceramics workshop.', 125000, 4],
    [3, 'The Long Table', 'Food & Drink', 'Olive Courtyard, Bengaluru', date(12, '18:00'),
      'A relaxed outdoor dinner with shared plates and a seasonal menu.', 149900, 24],
    [4, 'Slow Sunday Club', 'Wellness', 'Cubbon Park, Bengaluru', date(16, '08:30'),
      'Start the morning with a guided outdoor stretch and a gentle walk.', 0, 0],
  ] as const;
  for (const event of events) seed.run(...event);

  const demoEmail = 'alice@fakefail.com';
  if (!db.prepare('SELECT id FROM users WHERE email = ?').get(demoEmail)) {
    const salt = randomBytes(16).toString('hex');
    db.prepare('INSERT OR IGNORE INTO users (name, email, salt, password_hash) VALUES (?, ?, ?, ?)')
      .run('Alice', demoEmail, salt, scryptSync('1234abc', salt, 64).toString('hex'));
  }
  return db;
}
