import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../app.ts';
import { openDatabase } from '../db/database.ts';

test('only the owning vendor can publish a draft and booking changes its confirmed count', async (context) => {
  const db = openDatabase(':memory:');
  const server = createApp(db).listen(0, '127.0.0.1');
  context.after(async () => {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    db.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = 'http://127.0.0.1:' + address.port + '/api/';
  const request = (path: string, method = 'GET', body?: object, cookie = '') => fetch(base + path, {
    method, headers: { cookie, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  });
  async function login(email: string, password: string, role: string) {
    const response = await request('auth/login', 'POST', { email, password });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).role, role);
    const cookie = response.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie);
    return cookie;
  }
  const owner = await login('studio@weekender.test', 'demo-vendor-2026', 'vendor');
  const otherVendor = await login('collective@weekender.test', 'demo-vendor-2026', 'vendor');
  const customer = await login('alice@fakefail.com', '1234abc', 'customer');
  const signup = await request('auth/register', 'POST', {
    name: 'Test Customer', email: 'customer@weekender.test', password: 'test-customer-2026', role: 'vendor',
  });
  assert.equal(signup.status, 201);
  assert.equal((await signup.json()).role, 'customer');
  assert.equal((await request('vendor/events')).status, 401);
  assert.equal((await request('vendor/events', 'GET', undefined, customer)).status, 403);
  const draft = await request('vendor/events', 'POST', {
    title: 'Sunset Workshop', venue: 'Studio Terracotta', description: 'One seat for a ceramics class.',
    starts_at: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
    category: 'Workshops', capacity: 1, price_cents: 100,
  }, owner);
  assert.equal(draft.status, 201);
  const { id, status } = await draft.json();
  assert.equal(status, 'draft');

  async function publicEvent() {
    const response = await request('events');
    const events = await response.json() as { id: number; available: number }[];
    return events.find(event => event.id === id);
  }
  assert.equal(await publicEvent(), undefined);
  assert.equal((await request('vendor/events/' + id + '/publish', 'POST', undefined, otherVendor)).status, 404);
  assert.equal((await request('bookings', 'POST', { eventId: id, quantity: 1 }, customer)).status, 404);
  assert.equal((await request('vendor/events/' + id + '/publish', 'POST', undefined, owner)).status, 200);
  assert.equal((await publicEvent())?.available, 1);

  const booking = await request('bookings', 'POST', { eventId: id, quantity: 1 }, customer);
  assert.equal(booking.status, 201);
  const saved = await booking.json();
  assert.equal((await publicEvent())?.available, 0);
  const managed = await request('vendor/events', 'GET', undefined, owner);
  const events = await managed.json() as { id: number; booked: number }[];
  assert.equal(events.find(event => event.id === id)?.booked, 1);
  assert.equal((await request('bookings/' + saved.id, 'DELETE', undefined, customer)).status, 200);
  assert.equal((await publicEvent())?.available, 1);
});
