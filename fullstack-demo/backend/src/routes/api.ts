import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { authController } from '../controllers/auth.ts';
import { bookingController } from '../controllers/bookings.ts';
import { authService } from '../services/auth.ts';
import { bookingService } from '../services/bookings.ts';
import { rateLimit } from '../middleware/rate-limit.ts';
import { HttpError } from '../middleware/errors.ts';
import { vendorEvents } from '../services/vendor-events.ts';

export function apiRoutes(db: DatabaseSync, fault: string | undefined) {
  const router = Router();
  const auth = authController(authService(db));
  const booking = bookingController(bookingService(db, fault));
  const authLimit = rateLimit(8, 60_000);
  const vendor = vendorEvents(db);

  router.get('/health', (_request, response) => response.json({ status: 'ok' }));
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.use(rateLimit(180, 60_000));
  router.get('/', (_request, response) => response.json({
    name: 'Event-booking-platfrom API',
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
  const vendorRouter = Router();
  vendorRouter.use(auth.requireUser, (_request, response, next) => {
    if (response.locals.account.role !== 'vendor') throw new HttpError(403, 'Vendor access is required.');
    next();
  });
  vendorRouter.get('/events', (_request, response) => {
    response.json(vendor.list(response.locals.account.id));
  });
  vendorRouter.post('/events', (request, response) => {
    response.status(201).json(vendor.create(response.locals.account.id, request.body ?? {}));
  });
  vendorRouter.post('/events/:id/publish', (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(404, 'Event was not found.');
    response.json(vendor.publish(response.locals.account.id, id));
  });
  router.use('/vendor', vendorRouter);
  router.use((_request, response) => response.status(404).json({ error: 'API route was not found.' }));
  return router;
}
