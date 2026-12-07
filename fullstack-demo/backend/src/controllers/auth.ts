import type { Request, RequestHandler, Response } from 'express';
import { sessionAge } from '../services/auth.ts';
import type { authService } from '../services/auth.ts';
import { HttpError } from '../middleware/errors.ts';

const cookieName = 'weekender_session';
const cookieOptions = { httpOnly: true, sameSite: 'strict' as const, path: '/api', secure: process.env.DEMO_SECURE_COOKIE === '1' };

function sessionToken(request: Request) {
  for (const cookie of request.headers.cookie?.split(';') ?? []) {
    const [name, token] = cookie.trim().split('=', 2);
    if (name === cookieName && /^[A-Za-z0-9_-]{43}$/.test(token ?? '')) return token;
  }
  return '';
}

export function authController(service: ReturnType<typeof authService>) {
  function signIn(request: Request, response: Response, user: { id: number }, status: number) {
    service.revoke(sessionToken(request));
    response.cookie(cookieName, service.issue(user.id), { ...cookieOptions, maxAge: sessionAge });
    response.status(status).json(user);
  }

  const requireUser: RequestHandler = (request, response, next) => {
    const user = service.read(sessionToken(request));
    if (!user) throw new HttpError(401, 'Sign in to continue.');
    response.locals.account = user;
    next();
  };

  return {
    requireUser,
    async register(request: Request, response: Response) {
      signIn(request, response, await service.register(request.body ?? {}), 201);
    },
    async login(request: Request, response: Response) {
      signIn(request, response, await service.login(request.body ?? {}), 200);
    },
    me(request: Request, response: Response) {
      response.json(service.read(sessionToken(request)) ?? null);
    },
    logout(request: Request, response: Response) {
      service.revoke(sessionToken(request));
      response.clearCookie(cookieName, cookieOptions).status(204).end();
    },
  };
}
