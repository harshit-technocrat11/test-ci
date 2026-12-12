import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase } from '../db/database.ts';
import { bookingService } from './bookings.ts';

test('booking and cancellation update available tickets', (context) => {
  const db = openDatabase(':memory:');
  context.after(() => db.close());
  const service = bookingService(db);
  const booking = service.create(1, 2, 4)!;

  assert.equal(booking.status, 'confirmed');
  assert.equal(service.events().find(event => event.id === 2)?.available, 0);
  assert.throws(() => service.create(1, 2, 1), { status: 409 });

  service.cancel(1, Number(booking.id));
  assert.equal(service.events().find(event => event.id === 2)?.available, 4);
});

test('invalid ticket quantity leaves inventory unchanged', (context) => {
  const db = openDatabase(':memory:');
  context.after(() => db.close());
  const service = bookingService(db);

  assert.throws(() => service.create(1, 2, 5), { status: 400 });
  assert.equal(service.events().find(event => event.id === 2)?.available, 4);
});

test('the last-ticket demo fault rejects an otherwise available booking', (context) => {
  const db = openDatabase(':memory:');
  context.after(() => db.close());
  const service = bookingService(db, 'last-ticket');

  assert.throws(() => service.create(1, 2, 4), { status: 409 });
  assert.equal(service.events().find(event => event.id === 2)?.available, 4);
});
