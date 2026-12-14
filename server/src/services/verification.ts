import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import type { PendingVerification } from '@saucelab/shared';
import { env } from '../config/env.js';
import { UserModel } from '../models/User.js';
import { EmailSendBudgetModel, type EmailSendBudget } from '../models/EmailSendBudget.js';
import type { UserRecord } from '../validators/records.js';
import { HttpError } from '../middleware/errors.js';
import { sessionHash, sessionCookieOptions, clearSessionCookie, type UserDocument } from './sessions.js';
import { emailService, EmailDeliveryError } from './email/EmailService.js';

export const codeLifetimeMs = 10 * 60_000;
export const pendingLifetimeMs = 30 * 60_000;
export const resendCooldownMs = 60_000;
const key = () => new TextEncoder().encode(env.EMAIL_VERIFICATION_SECRET);
export const pendingCookieName = () => env.NODE_ENV === 'production' ? '__Host-saucelab_pending' : 'saucelab_pending';
export const pendingCsrf = (id: string) => createHmac('sha256', key()).update('pending-csrf:' + id).digest('base64url');
export const codeDigest = (userId: string, challengeId: string, code: string) => createHmac('sha256', key()).update(JSON.stringify(['email-verification', userId, challengeId, code])).digest('hex');
export const generateVerificationCode = (draw = () => randomInt(0, 1_000_000)) => draw().toString().padStart(6, '0');
export const userCollection = () => UserModel.db.collection<UserRecord & { __v?: number; updatedAt: Date }>('users');
export function verificationAvailable() { if (!env.EMAIL_VERIFICATION_SECRET) throw new HttpError(503, 'VERIFICATION_UNAVAILABLE', 'Email verification is not configured'); }
export function clearPendingCookie(res: Response) { res.clearCookie(pendingCookieName(), sessionCookieOptions()); }
export function pendingStatus(user: UserDocument, id: string, deliveryError: PendingVerification['deliveryError'] = null): PendingVerification {
 const [local, domain] = user.email.split('@'); const dot = domain!.lastIndexOf('.');
 const maskedEmail = `${local!.slice(0,1)}***@${domain!.slice(0,1)}***${dot > 0 ? domain!.slice(dot) : ''}`;
 const challenge = user.verificationChallenge;
 return { kind: 'verification_required', maskedEmail, csrfToken: pendingCsrf(id), expiresAt: user.pendingVerification!.expiresAt.toISOString(), resendAvailableAt: (challenge?.resendAt ?? new Date(0)).toISOString(), codeExpiresAt: challenge?.expiresAt.toISOString() ?? null, delivery: challenge?.delivery ?? 'not_sent', deliveryError };
}
export async function beginPending(user: UserDocument, res: Response) {
 verificationAvailable(); const id = randomBytes(32).toString('base64url');
 user.pendingVerification = { hash: sessionHash(id), expiresAt: new Date(Date.now() + pendingLifetimeMs) };
 user.sessions = [];
 await user.save();
 const token = await new SignJWT({ purpose: 'email-verification' }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setSubject(user.userId).setJti(id).setIssuer('saucelab').setAudience('saucelab-verification').setIssuedAt().setExpirationTime('30m').sign(key());
 clearSessionCookie(res);
 res.cookie(pendingCookieName(), token, { ...sessionCookieOptions(), maxAge: pendingLifetimeMs });
 return id;
}
export async function readPending(req: Request) {
 verificationAvailable();
 const matches = (req.headers.cookie ?? '').split(';').map((value) => value.trim()).filter((value) => value.startsWith(pendingCookieName() + '='));
 if (matches.length !== 1 || matches[0]!.length > 2200) throw new HttpError(401, 'PENDING_SESSION_INVALID', 'Sign in to resume verification');
 try {
  const { payload } = await jwtVerify(matches[0]!.slice(pendingCookieName().length + 1), key(), { algorithms: ['HS256'], issuer: 'saucelab', audience: 'saucelab-verification', requiredClaims: ['sub', 'jti', 'exp', 'iat'], maxTokenAge: '30m' });
  if (payload.purpose !== 'email-verification' || typeof payload.sub !== 'string' || typeof payload.jti !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(payload.jti)) throw new Error('Invalid context');
  return { userId: payload.sub, id: payload.jti };
 } catch { throw new HttpError(401, 'PENDING_SESSION_INVALID', 'Sign in to resume verification'); }
}
export async function reserveDailyEmail() {
 const day = new Date().toISOString().slice(0,10);
 await EmailSendBudgetModel.createIndexes();
 try {
  const result = await EmailSendBudgetModel.db.collection<EmailSendBudget>('email_send_budgets').findOneAndUpdate({ _id: day, attempts: { $lt: env.EMAIL_DAILY_LIMIT } }, { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + 3 * 86_400_000) } }, { upsert: true, returnDocument: 'after' });
  if (!result) throw new HttpError(429, 'EMAIL_DAILY_LIMIT', 'Email sending is temporarily limited');
 } catch (error) {
  if (error instanceof HttpError || (error && typeof error === 'object' && 'code' in error && error.code === 11000)) throw new HttpError(429, 'EMAIL_DAILY_LIMIT', 'Email sending is temporarily limited');
  throw error;
 }
}
export async function sendVerification(userId: string, pendingId: string) {
 verificationAvailable(); const now = new Date(); const day = now.toISOString().slice(0,10); const collection = userCollection();
 const identity = { userId, emailVerified: { $ne: true }, 'pendingVerification.hash': sessionHash(pendingId), 'pendingVerification.expiresAt': { $gt: now } };
 await collection.updateOne({ ...identity, 'verificationLimits.day': { $ne: day } }, { $set: { verificationLimits: { day, sendAttempts: 0, failedAttempts: 0 } }, $inc: { __v: 1 } });
 const previous = await collection.findOne(identity, { projection: { verificationChallenge: 1 } });
 let code = generateVerificationCode();
 // Avoid the rare numeric repeat as well as replacing the challenge identifier.
 while (previous?.verificationChallenge && /^[a-f0-9]{64}$/.test(previous.verificationChallenge.digest) && timingSafeEqual(Buffer.from(previous.verificationChallenge.digest, 'hex'), Buffer.from(codeDigest(userId, previous.verificationChallenge.id, code), 'hex'))) code = generateVerificationCode();
 const id = randomUUID();
 const challenge: NonNullable<UserRecord['verificationChallenge']> = { id, digest: codeDigest(userId, id, code), createdAt: now, expiresAt: new Date(now.getTime() + codeLifetimeMs), resendAt: new Date(now.getTime() + resendCooldownMs), attempts: 0, consumedAt: null, delivery: 'sending' };
 const reserved = await collection.findOneAndUpdate({ ...identity, 'verificationLimits.sendAttempts': { $lt: env.EMAIL_ACCOUNT_DAILY_LIMIT }, 'verificationLimits.failedAttempts': { $lt: 10 }, $or: [{ verificationChallenge: null }, { 'verificationChallenge.resendAt': { $lte: now } }] }, { $set: { verificationChallenge: challenge, updatedAt: now }, $inc: { 'verificationLimits.sendAttempts': 1, __v: 1 } }, { returnDocument: 'after' });
 if (!reserved) {
  const user = await UserModel.findOne({ userId });
  if (!user || !user.pendingVerification || user.pendingVerification.hash !== sessionHash(pendingId)) throw new HttpError(401, 'PENDING_SESSION_INVALID', 'Sign in to resume verification');
  if ((user.verificationLimits?.failedAttempts ?? 0) >= 10 || (user.verificationLimits?.sendAttempts ?? 0) >= env.EMAIL_ACCOUNT_DAILY_LIMIT) throw new HttpError(429, 'VERIFICATION_DAILY_LIMIT', 'Verification attempts are temporarily limited');
  throw new HttpError(429, 'VERIFICATION_COOLDOWN', 'Wait before requesting another code');
 }
 let delivery: 'sent' | 'failed' | 'uncertain' = 'sent';
 let error: HttpError | null = null;
 try { await reserveDailyEmail(); await emailService().sendVerification(reserved.email, code, reserved.preferredLanguage); }
 catch (failure) {
  delivery = failure instanceof EmailDeliveryError && failure.reason === 'DELIVERY_UNCERTAIN' ? 'uncertain' : 'failed';
  error = failure instanceof HttpError ? failure : new HttpError(failure instanceof EmailDeliveryError && failure.reason === 'QUOTA_REACHED' ? 429 : 503, delivery === 'uncertain' ? 'EMAIL_DELIVERY_UNCERTAIN' : 'EMAIL_UNAVAILABLE', 'Verification email could not be confirmed');
  console.error('Verification email not confirmed; sensitive provider details withheld');
 }
 // Updating only the reserved challenge cannot resurrect an older code after a resend.
 await collection.updateOne({ userId, 'verificationChallenge.id': id }, { $set: { 'verificationChallenge.delivery': delivery }, $inc: { __v: 1 } });
 if (error) throw error;
}
export async function consumeVerification(user: UserDocument, pendingId: string, code: string, session: { hash: string; expiresAt: Date }) {
 const now = new Date(); const challenge = user.verificationChallenge;
 if (user.emailVerified) throw new HttpError(409, 'EMAIL_ALREADY_VERIFIED', 'Email already verified');
 if (!challenge) throw new HttpError(400, 'OTP_INVALID', 'Request a verification code');
 if (challenge.consumedAt) throw new HttpError(409, 'OTP_CONSUMED', 'Code already used');
 if (challenge.expiresAt.getTime() <= now.getTime()) throw new HttpError(400, 'OTP_EXPIRED', 'Code expired');
 if (challenge.attempts >= 5 || (user.verificationLimits?.failedAttempts ?? 0) >= 10) throw new HttpError(429, 'OTP_ATTEMPTS_EXCEEDED', 'Too many verification attempts');
 const filter = { userId: user.userId, emailVerified: { $ne: true }, 'pendingVerification.hash': sessionHash(pendingId), 'pendingVerification.expiresAt': { $gt: now }, 'verificationChallenge.id': challenge.id, 'verificationChallenge.consumedAt': null, 'verificationChallenge.expiresAt': { $gt: now }, 'verificationChallenge.attempts': { $lt: 5 }, 'verificationLimits.failedAttempts': { $lt: 10 } };
 const matches = timingSafeEqual(Buffer.from(challenge.digest, 'hex'), Buffer.from(codeDigest(user.userId, challenge.id, code), 'hex'));
 if (!matches) {
  await userCollection().updateOne(filter, { $inc: { 'verificationChallenge.attempts': 1, 'verificationLimits.failedAttempts': 1, __v: 1 }, $set: { updatedAt: now } });
  throw new HttpError(400, 'OTP_INVALID', 'Incorrect verification code');
 }
 const verified = await userCollection().findOneAndUpdate(filter, { $set: { emailVerified: true, emailVerifiedAt: now, 'verificationChallenge.consumedAt': now, pendingVerification: null, sessions: [session], updatedAt: now }, $inc: { __v: 1 } }, { returnDocument: 'after' });
 if (!verified) throw new HttpError(409, 'OTP_CONSUMED', 'Code no longer available');
 return new UserModel(verified);
}
