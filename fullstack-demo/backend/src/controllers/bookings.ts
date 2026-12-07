import type { Request, Response } from 'express';
import type { bookingService } from '../services/bookings.ts';
import { HttpError } from '../middleware/errors.ts';

export function bookingController(service: ReturnType<typeof bookingService>) {
  return {
    events(_request: Request, response: Response) {
      response.json(service.events());
    },
    list(_request: Request, response: Response) {
      response.json(service.list(response.locals.account.id));
    },
    create(request: Request, response: Response) {
      response.status(201).json(service.create(response.locals.account.id, request.body?.eventId, request.body?.quantity));
    },
    cancel(request: Request, response: Response) {
      const id = Number(request.params.id);
      if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, 'Enter a valid booking ID.');
      response.json(service.cancel(response.locals.account.id, id));
    },
  };
}
