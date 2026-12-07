import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { authController } from '../controllers/auth.ts';
import { bookingController } from '../controllers/bookings.ts';
import { authService } from '../services/auth.ts';
import { bookingService } from '../services/bookings.ts';
import { rateLimit } from '../middleware/rate-limit.ts';

export function apiRoutes(db: DatabaseSync, fault: string | undefined) {
  const router = Router();
  const auth = authController(authService(db));
  const booking = bookingController(bookingService(db, fault));
  const authLimit = rateLimit(8, 60_000);

  router.get('/health', (_request, response) => response.json({ status: 'ok' }));
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.use(rateLimit(180, 60_000));
  router.get('/', (_request, response) => response.json({
    name: 'Weekender API',
    links: { app: '/', health: '/api/health', events: '/api/events' },
  }));
  router.get('/config', (_request, response) => response.json({ hideFeedback: fault === 'hidden-feedback' }));
  router.post('/auth/register', authLimit, auth.register);
  router.post('/auth/login', authLimit, auth.login);
  router.post('/auth/logout', auth.logout);
  router.get('/auth/me', auth.me);
  router.get('/events', booking.events);
  router.get('/bookings', auth.requireUser, booking.list);
  router.post('/bookings', auth.requireUser, booking.create);
  router.delete('/bookings/:id', auth.requireUser, booking.cancel);
  router.use((_request, response) => response.status(404).json({ error: 'API route was not found.' }));
  return router;
}
