import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { UserModel } from '../models/User.js';
import { publicUserSchema } from '@saucelab/shared';
import { HttpError } from '../middleware/errors.js';

export const sessionLifetimeMs = 24 * 60 * 60 * 1000;
export const sessionCookieName = () => env.NODE_ENV === 'production' ? '__Host-saucelab_session' : 'saucelab_session';
export const sessionCookieOptions = (): CookieOptions => ({ httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
const key = () => new TextEncoder().encode(env.JWT_SECRET);
export const sessionHash = (id: string) => createHash('sha256').update(id).digest('hex');
export const csrfToken = (id: string) => createHmac('sha256', key()).update('saucelab-csrf:' + id).digest('base64url');
export type UserDocument = InstanceType<typeof UserModel>;
export const publicUser = (user: UserDocument) => publicUserSchema.parse({ id: user.userId, name: user.name, email: user.email, accountType: user.accountType, preferredLanguage: user.preferredLanguage, restaurant: user.restaurant, emailVerified: user.emailVerified, emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null });
export function clearSessionCookie(res: Response) { res.clearCookie(sessionCookieName(), sessionCookieOptions()); }
export function readSessionCookie(req: Request) {
  const cookies = (req.headers.cookie ?? '').split(';').map((item) => item.trim());
  const matches = cookies.filter((item) => item.startsWith(sessionCookieName() + '='));
  if (matches.length !== 1) return undefined;
  const value = matches[0]!.slice(sessionCookieName().length + 1);
  return value.length <= 2048 ? value : undefined;
}
export async function readSession(token: string) {
  const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'], issuer: 'saucelab', audience: 'saucelab-web', requiredClaims: ['exp', 'iat', 'sub', 'jti'], maxTokenAge: '24h' });
  if (typeof payload.sub !== 'string' || typeof payload.jti !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(payload.jti)) return null;
  return { userId: payload.sub, id: payload.jti };
}
export async function prepareSession(userId: string) {
  const id = randomBytes(32).toString('base64url');
  const now = Date.now();
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setSubject(userId).setJti(id).setIssuedAt().setIssuer('saucelab').setAudience('saucelab-web').setExpirationTime('24h').sign(key());
  return { id, token, record: { hash: sessionHash(id), expiresAt: new Date(now + sessionLifetimeMs) } };
}
export function attachSession(res: Response, prepared: Awaited<ReturnType<typeof prepareSession>>) { res.cookie(sessionCookieName(), prepared.token, { ...sessionCookieOptions(), maxAge: sessionLifetimeMs }); }
export async function issueSession(user: UserDocument, res: Response) {
  if (user.emailVerified !== true) throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Email verification required');
  const prepared = await prepareSession(user.userId);
  const now = Date.now();
  user.sessions = [...user.sessions.filter((item) => item.expiresAt.getTime() > now).slice(-4), prepared.record];
  await user.save();
  attachSession(res, prepared);
  return { data: { user: publicUser(user), csrfToken: csrfToken(prepared.id) } };
}
