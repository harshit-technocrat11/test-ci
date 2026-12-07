import type { ErrorRequestHandler } from 'express';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
  } else if (error?.status === 400) {
    response.status(400).json({ error: 'Send a valid JSON request.' });
  } else if (error?.status === 413) {
    response.status(413).json({ error: 'The request is too large.' });
  } else {
    console.error(error);
    response.status(500).json({ error: 'The request could not be completed.' });
  }
};
