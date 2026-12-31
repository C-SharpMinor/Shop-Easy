import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;
  readonly code?: string;

  constructor(statusCode: number, message: string, details?: unknown, code?: string) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
  }
}

interface BodyParserError {
  type?: string;
  status?: number;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    }));
    const primaryMessage =
      details[0]?.message || 'Please check the information you entered and try again.';

    res.status(400).json({
      error: primaryMessage,
      code: 'VALIDATION_ERROR',
      details,
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  const bodyParserErr = err as BodyParserError | null;
  if (bodyParserErr && typeof bodyParserErr === 'object') {
    if (bodyParserErr.type === 'entity.parse.failed') {
      res.status(400).json({
        error: 'Invalid JSON request body. Please refresh the page and try again.',
        code: 'INVALID_JSON',
      });
      return;
    }

    if (bodyParserErr.type === 'entity.too.large' || bodyParserErr.status === 413) {
      res.status(413).json({
        error: 'Request payload is too large. Please shorten your input and try again.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
  }

  console.error('[server error]', err);
  res.status(500).json({
    error: 'Something went wrong on our side. Please try again in a moment.',
    code: 'INTERNAL_ERROR',
  });
}
