import type { DatabaseSync } from 'node:sqlite';
import { HttpError } from '../middleware/errors.ts';

const availability = `
  SELECT id, title, category, venue, starts_at, description, price_cents, capacity, capacity - COALESCE((
    SELECT SUM(quantity) FROM bookings WHERE event_id = events.id AND status = 'confirmed'
  ), 0) AS available FROM events
`;

export function bookingService(db: DatabaseSync, fault?: string) {
  const eventById = db.prepare(availability + " WHERE id = ? AND status = 'published'");
  const ticket = db.prepare('SELECT * FROM bookings WHERE id = ?');

  return {
    events() {
      return db.prepare(availability + " WHERE status = 'published' ORDER BY starts_at, id").all();
    },
    list(userId: number) {
      return db.prepare(`
        SELECT bookings.*, events.title, events.venue, events.starts_at, events.price_cents FROM bookings
        JOIN events ON events.id = bookings.event_id WHERE user_id = ? ORDER BY bookings.id DESC
      `).all(userId);
    },
    create(userId: number, eventId: unknown, quantity: unknown) {
      if (typeof eventId !== 'number' || !Number.isSafeInteger(eventId)
        || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 4) {
        throw new HttpError(400, 'Choose an event and between 1 and 4 tickets.');
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        const event = eventById.get(eventId) as { available: number; starts_at: string } | undefined;
        if (!event) throw new HttpError(404, 'Event was not found.');
        if (Date.parse(event.starts_at + '+05:30') <= Date.now()) {
          throw new HttpError(409, 'Ticket sales for this event have ended.');
        }
        if (event.available < quantity || (fault === 'last-ticket' && event.available === quantity)) {
          throw new HttpError(409, 'There are not enough tickets left for this booking.');
        }
        const result = db.prepare('INSERT INTO bookings (user_id, event_id, quantity) VALUES (?, ?, ?)')
          .run(userId, eventId, quantity);
        const booking = ticket.get(result.lastInsertRowid);
        db.exec('COMMIT');
        return booking;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    cancel(userId: number, id: number) {
      const booking = db.prepare(`
        UPDATE bookings SET status = 'cancelled' WHERE id = ? AND user_id = ? RETURNING *
      `).get(id, userId);
      if (!booking) throw new HttpError(404, 'Booking was not found.');
      return booking;
    },
  };
}
