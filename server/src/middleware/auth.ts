import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { databaseStatus } from '../config/database.js';
import { isTrustedClientOrigin } from '../config/origin.js';
import { HttpError } from './errors.js';
import { UserModel } from '../models/User.js';
import { readSessionCookie, readSession, sessionHash, csrfToken, clearSessionCookie, type UserDocument } from '../services/sessions.js';

export interface AuthContext { user: UserDocument; sessionId: string }
declare module 'express-serve-static-core' { interface Locals { auth: AuthContext } }
export const authAvailable: RequestHandler = (_req, _res, next) => {
  if (!env.JWT_SECRET) return next(new HttpError(503, 'AUTH_UNAVAILABLE', 'Authentication is not configured'));
  if (databaseStatus() !== 'connected') return next(new HttpError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable'));
  next();
};
export const trustedMutation: RequestHandler = (req, _res, next) => {
  if (!isTrustedClientOrigin(req.get('Origin')) || (req.get('Sec-Fetch-Site') === 'cross-site')) return next(new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Origin not allowed'));
  if (!req.is('application/json')) return next(new HttpError(415, 'JSON_REQUIRED', 'JSON request required'));
  next();
};
export const requireAuth: RequestHandler = async (req, res, next) => {
  let session;
  try { const token = readSessionCookie(req); session = token ? await readSession(token) : null; } catch { session = null; }
  if (!session) { clearSessionCookie(res); return next(new HttpError(401, 'UNAUTHENTICATED', 'Sign in required')); }
  try {
    const user = await UserModel.findOne({ userId: session.userId, emailVerified: true, sessions: { $elemMatch: { hash: sessionHash(session.id), expiresAt: { $gt: new Date() } } } });
    if (!user) { clearSessionCookie(res); return next(new HttpError(401, 'UNAUTHENTICATED', 'Sign in required')); }
    res.locals.auth = { user, sessionId: session.id };
    next();
  } catch { next(new HttpError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable')); }
};
export const requireCsrf: RequestHandler = (req, res, next) => {
  const received = req.get('X-CSRF-Token') ?? '';
  const expected = csrfToken(res.locals.auth.sessionId);
  if (!/^[A-Za-z0-9_-]{43}$/.test(received) || !timingSafeEqual(Buffer.from(received), Buffer.from(expected))) return next(new HttpError(403, 'CSRF_INVALID', 'Refresh the session before retrying'));
  next();
};
