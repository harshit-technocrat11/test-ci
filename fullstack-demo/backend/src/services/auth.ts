import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { DatabaseSync } from 'node:sqlite';
import { HttpError } from '../middleware/errors.ts';

const deriveKey = promisify(scrypt);
export const sessionAge = 8 * 60 * 60 * 1000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
type Account = { id: number; name: string; email: string; role: 'customer' | 'vendor' };
type Credentials = Account & { salt: string; password_hash: string };

export function authService(db: DatabaseSync) {
  const find = db.prepare('SELECT * FROM users WHERE email = ?');
  return {
    async register(body: Record<string, unknown>) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = body.password;
      if (!name || name.length > 80 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || typeof password !== 'string' || password.length < 10 || password.length > 128) {
        throw new HttpError(400, 'Enter a name, valid email, and password of 10–128 characters.');
      }
      const salt = randomBytes(16).toString('hex');
      const key = await deriveKey(password, salt, 64) as Buffer;
      const result = db.prepare('INSERT OR IGNORE INTO users (name, email, salt, password_hash) VALUES (?, ?, ?, ?)')
        .run(name, email, salt, key.toString('hex'));
      if (!result.changes) throw new HttpError(409, 'An account already exists for that email.');
      return { id: Number(result.lastInsertRowid), name, email, role: 'customer' as const };
    },
    async login(body: Record<string, unknown>) {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = body.password;
      if (typeof password !== 'string' || password.length > 128 || email.length > 254) {
        throw new HttpError(401, 'Email or password is incorrect.');
      }
      const row = find.get(email) as Credentials | undefined;
      const key = await deriveKey(password, row?.salt ?? 'weekender-invalid-account', 64) as Buffer;
      const matches = timingSafeEqual(key, row ? Buffer.from(row.password_hash, 'hex') : Buffer.alloc(64));
      if (!row || !matches) throw new HttpError(401, 'Email or password is incorrect.');
      return { id: row.id, email: row.email, name: row.name, role: row.role };
    },
    issue(userId: number) {
      const token = randomBytes(32).toString('base64url');
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), userId, Date.now() + sessionAge);
      return token;
    },
    read(token: string) {
      return db.prepare(`
        SELECT users.id, users.name, users.email, users.role FROM sessions JOIN users ON users.id = sessions.user_id
        WHERE token_hash = ? AND expires_at > ?
      `).get(digest(token), Date.now()) as Account | undefined;
    },
    revoke(token: string) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(digest(token));
    },
  };
}
