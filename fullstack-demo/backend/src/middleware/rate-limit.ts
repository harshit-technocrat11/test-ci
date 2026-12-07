import type { RequestHandler } from 'express';

export function rateLimit(max: number, windowMs: number): RequestHandler {
  const entries = new Map<string, { count: number; expires: number }>();
  let nextSweep = 0;
  return (request, response, next) => {
    const now = Date.now();
    if (now >= nextSweep) {
      for (const [key, entry] of entries) {
        if (entry.expires <= now) entries.delete(key);
      }
      nextSweep = now + windowMs;
    }

    const key = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const previous = entries.get(key);
    const entry = previous && previous.expires > now ? previous : { count: 0, expires: now + windowMs };
    entries.set(key, entry);
    entry.count++;
    if (entry.count > max) {
      response.set('Retry-After', String(Math.ceil((entry.expires - now) / 1000)));
      response.status(429).json({ error: 'Too many attempts. Please wait and try again.' });
      return;
    }
    next();
  };
}
