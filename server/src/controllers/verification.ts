import type { RequestHandler } from 'express';
import { verificationCodeSchema, emptyInputSchema, deliveryErrorSchema } from '@saucelab/shared';
import { validateBody } from '../middleware/validate.js';
import { HttpError } from '../middleware/errors.js';
import { pendingStatus, sendVerification, consumeVerification, clearPendingCookie, userCollection } from '../services/verification.js';
import { UserModel } from '../models/User.js';
import { prepareSession, attachSession, publicUser, csrfToken, sessionHash } from '../services/sessions.js';

export const pendingMe: RequestHandler = (_req, res) => { res.json({ data: pendingStatus(res.locals.pending.user, res.locals.pending.id) }); };
export const resendVerification = validateBody(emptyInputSchema, () => async (_req, res, next) => {
 try { await sendVerification(res.locals.pending.user.userId, res.locals.pending.id); const user = await UserModel.findOne({ userId: res.locals.pending.user.userId }).orFail(); res.json({ data: pendingStatus(user, res.locals.pending.id) }); }
 catch (error) { next(error instanceof HttpError ? error : new HttpError(503, 'DATABASE_UNAVAILABLE', 'Account service temporarily unavailable')); }
});
export const verifyEmail = validateBody(verificationCodeSchema, (body) => async (_req, res, next) => {
 try {
  const session = await prepareSession(res.locals.pending.user.userId);
  const user = await consumeVerification(res.locals.pending.user, res.locals.pending.id, body.code, session.record);
  clearPendingCookie(res); attachSession(res, session);
  res.json({ data: { user: publicUser(user), csrfToken: csrfToken(session.id) } });
 } catch (error) { next(error instanceof HttpError ? error : new HttpError(503, 'DATABASE_UNAVAILABLE', 'Account service temporarily unavailable')); }
});
export const cancelPending = validateBody(emptyInputSchema, () => async (_req, res, next) => {
 try { await userCollection().updateOne({ userId: res.locals.pending.user.userId, 'pendingVerification.hash': sessionHash(res.locals.pending.id) }, { $set: { pendingVerification: null }, $inc: { __v: 1 } }); clearPendingCookie(res); res.json({ data: { success: true } }); }
 catch { next(new HttpError(503, 'DATABASE_UNAVAILABLE', 'Account service temporarily unavailable')); }
});
export async function registrationDelivery(userId: string, id: string) {
 try { await sendVerification(userId, id); return null; }
 catch (error) { const result = deliveryErrorSchema.safeParse(error instanceof HttpError ? error.code : 'EMAIL_UNAVAILABLE'); return result.success ? result.data : 'EMAIL_UNAVAILABLE' as const; }
}
