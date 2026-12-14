import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { UserModel } from '../models/User.js';
import { HttpError } from './errors.js';
import { readPending, pendingCsrf, clearPendingCookie } from '../services/verification.js';
import { sessionHash, type UserDocument } from '../services/sessions.js';

declare module 'express-serve-static-core' { interface Locals { pending: { user: UserDocument; id: string } } }
export const requirePending: RequestHandler = async (req, res, next) => {
 try {
  const context = await readPending(req); const user = await UserModel.findOne({ userId: context.userId });
  if (user?.emailVerified) throw new HttpError(409, 'EMAIL_ALREADY_VERIFIED', 'Email already verified');
  if (!user || !user.pendingVerification || user.pendingVerification.hash !== sessionHash(context.id) || user.pendingVerification.expiresAt.getTime() <= Date.now()) throw new HttpError(401, 'PENDING_SESSION_INVALID', 'Sign in to resume verification');
  res.locals.pending = { user, id: context.id }; next();
 } catch (error) {
  if (error instanceof HttpError) { if (error.status === 401 || error.status === 409) clearPendingCookie(res); next(error); }
  else next(new HttpError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable'));
 }
};
export const requirePendingCsrf: RequestHandler = (req, res, next) => {
 const received = req.get('X-CSRF-Token') ?? ''; const expected = pendingCsrf(res.locals.pending.id);
 if (!/^[A-Za-z0-9_-]{43}$/.test(received) || !timingSafeEqual(Buffer.from(received), Buffer.from(expected))) return next(new HttpError(403, 'CSRF_INVALID', 'Refresh verification before retrying'));
 next();
};
