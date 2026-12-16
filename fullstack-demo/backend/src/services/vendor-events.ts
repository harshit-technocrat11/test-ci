import type { DatabaseSync } from 'node:sqlite';
import { HttpError } from '../middleware/errors.ts';

const categories = new Set(['Music', 'Workshops', 'Food & Drink', 'Wellness']);

export function vendorEvents(db: DatabaseSync) {
  return {
    list(vendorId: number) {
      return db.prepare(`
        SELECT e.id, e.title, e.venue, e.starts_at, e.capacity, e.status,
          COALESCE(SUM(b.quantity), 0) AS booked
        FROM events e LEFT JOIN bookings b ON b.event_id = e.id AND b.status = 'confirmed'
        WHERE e.vendor_id = ? GROUP BY e.id ORDER BY e.starts_at, e.id
      `).all(vendorId);
    },
    create(vendorId: number, body: Record<string, unknown>) {
      const title = String(body.title ?? '').trim();
      const venue = String(body.venue ?? '').trim();
      const description = String(body.description ?? '').trim();
      const category = String(body.category ?? '');
      const startsAt = String(body.starts_at ?? '');
      const startsAtTime = Date.parse(startsAt + '+05:30');
      const { capacity, price_cents: price } = body;
      if (!title || title.length > 100 || !venue || venue.length > 120
        || !description || description.length > 600 || !categories.has(category)
        || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startsAt)
        || !Number.isFinite(startsAtTime) || startsAtTime <= Date.now()
        || typeof capacity !== 'number' || !Number.isInteger(capacity) || capacity < 1 || capacity > 1000
        || typeof price !== 'number' || !Number.isInteger(price) || price < 0 || price > 10_000_000) {
        throw new HttpError(400, 'Enter valid event details, a future time (IST), and capacity from 1 to 1,000.');
      }
      return db.prepare(`
        INSERT INTO events (vendor_id, title, category, venue, starts_at, description, price_cents, capacity, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft') RETURNING id, status
      `).get(vendorId, title, category, venue, startsAt, description, price, capacity);
    },
    publish(vendorId: number, eventId: number) {
      const event = db.prepare('SELECT starts_at FROM events WHERE id = ? AND vendor_id = ?')
        .get(eventId, vendorId) as { starts_at: string } | undefined;
      if (!event) throw new HttpError(404, 'Event was not found.');
      if (Date.parse(event.starts_at + '+05:30') <= Date.now()) {
        throw new HttpError(409, 'Publish events with a future start time.');
      }
      return db.prepare("UPDATE events SET status = 'published' WHERE id = ? AND vendor_id = ? RETURNING id, status")
        .get(eventId, vendorId);
    },
  };
}
