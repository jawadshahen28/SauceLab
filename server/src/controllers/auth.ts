import type { RequestHandler } from 'express';
import { registerInputSchema, loginInputSchema, profileInputSchema, passwordInputSchema } from '@saucelab/shared';
import { validateBody } from '../middleware/validate.js';
import { HttpError } from '../middleware/errors.js';
import { UserModel } from '../models/User.js';
import { hashPassword, verifyPassword, dummyPasswordHash } from '../services/passwords.js';
import { issueSession, csrfToken, publicUser, sessionHash, clearSessionCookie } from '../services/sessions.js';
import { beginPending, pendingStatus, clearPendingCookie, verificationAvailable } from '../services/verification.js';
import { registrationDelivery } from './verification.js';

function failure(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error && typeof error === 'object' && 'code' in error && error.code === 11000) return new HttpError(409, 'REGISTRATION_UNAVAILABLE', 'Unable to register; sign in to resume an existing account');
  if (error instanceof Error && error.name === 'VersionError') return new HttpError(409, 'CONCURRENT_UPDATE', 'Please retry this change');
  return new HttpError(503, 'DATABASE_UNAVAILABLE', 'Account service temporarily unavailable');
}
export const register = validateBody(registerInputSchema, (body) => async (_req, res, next) => {
  try {
    verificationAvailable();
    await UserModel.createIndexes();
    if (await UserModel.exists({ email: body.email })) throw new HttpError(409, 'REGISTRATION_UNAVAILABLE', 'Unable to register; sign in to resume an existing account');
    const user = new UserModel({ name: body.name, email: body.email, accountType: body.accountType, preferredLanguage: body.preferredLanguage, restaurant: body.restaurant, passwordHash: await hashPassword(body.password) });
    const id = await beginPending(user, res);
    const deliveryError = await registrationDelivery(user.userId, id);
    const pending = await UserModel.findOne({ userId: user.userId }).orFail();
    res.status(202).json({ data: pendingStatus(pending, id, deliveryError) });
  } catch (error) { next(failure(error)); }
});
export const login = validateBody(loginInputSchema, (body) => async (_req, res, next) => {
  try {
    const user = await UserModel.findOne({ email: body.email }).select('+passwordHash');
    const valid = await verifyPassword(user?.passwordHash ?? await dummyPasswordHash(), body.password);
    if (!user || !valid) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
    if (!user.emailVerified) { const id = await beginPending(user, res); res.status(202).json({ data: pendingStatus(user, id) }); return; }
    clearPendingCookie(res);
    res.json(await issueSession(user, res));
  } catch (error) { next(failure(error)); }
});
export const me: RequestHandler = (_req, res) => { res.json({ data: { user: publicUser(res.locals.auth.user), csrfToken: csrfToken(res.locals.auth.sessionId) } }); };
export const logout: RequestHandler = async (_req, res, next) => {
  try {
    // Internal, narrowly scoped atomic revocation. No request object enters a query.
    await UserModel.db.collection<import('../validators/records.js').UserRecord & { __v?: number; updatedAt: Date }>('users').updateOne({ userId: res.locals.auth.user.userId }, { $pull: { sessions: { hash: sessionHash(res.locals.auth.sessionId) } }, $inc: { __v: 1 }, $set: { updatedAt: new Date() } });
    clearSessionCookie(res);
    res.json({ data: { success: true } });
  } catch (error) { next(failure(error)); }
};
export const updateProfile = validateBody(profileInputSchema, (body) => async (_req, res, next) => {
  try {
    const user = res.locals.auth.user;
    if (user.accountType === 'restaurant' && body.accountType !== 'restaurant') throw new HttpError(400, 'ACCOUNT_DOWNGRADE_NOT_ALLOWED', 'Restaurant accounts cannot downgrade');
    user.name = body.name; user.preferredLanguage = body.preferredLanguage; user.accountType = body.accountType; user.restaurant = body.restaurant;
    await user.save();
    me(_req, res, next);
  } catch (error) { next(failure(error)); }
});
export const changePassword = validateBody(passwordInputSchema, (body) => async (_req, res, next) => {
  try {
    const user = await UserModel.findOne({ userId: res.locals.auth.user.userId }).select('+passwordHash');
    if (!user || !user.emailVerified || !user.sessions.some((session) => session.hash === sessionHash(res.locals.auth.sessionId))) throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in required');
    if (!await verifyPassword(user.passwordHash, body.currentPassword)) throw new HttpError(401, 'CURRENT_PASSWORD_INVALID', 'Current password is incorrect');
    user.passwordHash = await hashPassword(body.password); user.sessions = [];
    await user.save();
    clearSessionCookie(res);
    res.json({ data: { success: true } });
  } catch (error) { next(failure(error)); }
});
