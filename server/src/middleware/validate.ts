import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { ApiErrorResponse } from '../types/api.js';

// Consumers use the returned, parsed value, never the original untrusted body.
export function validateBody<T>(schema: z.ZodType<T>, handler: (body: T) => RequestHandler): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const body: ApiErrorResponse = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          fields: result.error.issues.map((issue) => issue.path.join('.'))
        }
      };
      res.status(400).json(body);
      return;
    }
    return handler(result.data)(req, res, next);
  };
}
