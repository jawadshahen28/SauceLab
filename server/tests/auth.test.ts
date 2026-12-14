import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { SignJWT } from 'jose';
import argon2 from 'argon2';
import { testInbox } from './emailFixture.js';

// Override before env/app imports: no test ever receives the live Atlas URI or key.
process.env.MONGODB_URI = ''; process.env.JWT_SECRET = randomBytes(48).toString('base64url'); process.env.NODE_ENV = 'test'; process.env.CLIENT_URL = 'http://localhost:5173';
process.env.EMAIL_PROVIDER = ''; process.env.BREVO_API_KEY = ''; process.env.BREVO_SENDER_EMAIL = ''; process.env.EMAIL_VERIFICATION_SECRET = randomBytes(48).toString('base64url');
const root = resolve(fileURLToPath(new URL('../../.cache/', import.meta.url)));
await mkdir(root, { recursive: true });
const path = await mkdtemp(resolve(root, 'auth-test-'));
if (!path.startsWith(root + sep)) throw new Error('Unsafe isolated test path');
const mongo = await MongoMemoryServer.create({ binary: { downloadDir: resolve(root, 'mongodb-binaries') }, instance: { dbName: 'saucelab_auth_test', dbPath: path, ip: '127.0.0.1' } });
const { env } = await import('../src/config/env.js');
const { connectDatabase, disconnectDatabase } = await import('../src/config/database.js');
const { UserModel } = await import('../src/models/User.js');
const { app } = await import('../src/app.js');
const { setEmailProviderForTests } = await import('../src/services/email/EmailService.js');
const inbox = testInbox(); setEmailProviderForTests(inbox.provider);
const { credentialLimiter, registerLimiter, profileLimiter } = await import('../src/routes/auth.js');
const { sessionCookieOptions, sessionCookieName } = await import('../src/services/sessions.js');
let server: Server; let base: string; let sequence = 0;
const password = 'Isolated-fixture-Password42!';
const business = { businessName: 'TEST ONLY Kitchen', businessType: 'Restaurant', country: 'Türkiye', city: null };
function input(extra: Record<string, unknown> = {}) { return { name: 'Isolated Fixture', email: `auth-${++sequence}@example.invalid`, password, confirmPassword: password, accountType: 'personal', preferredLanguage: 'en', restaurant: null, ...extra }; }
async function call(path: string, method = 'GET', body?: unknown, cookie = '', csrf = '', extra: Record<string, string> = {}) {
  return fetch(base + path, { method, headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function register(extra: Record<string, unknown> = {}) {
  const data = input(extra); const registration = await call('/api/auth/register', 'POST', data); assert.equal(registration.status, 202);
  const pending = await registration.json(); const pendingCookie = registration.headers.getSetCookie().find((cookie) => cookie.startsWith('saucelab_pending='))!.split(';')[0]!;
  const response = await call('/api/auth/verify-email', 'POST', { code: inbox.code(data.email.trim().toLowerCase()) }, pendingCookie, pending.data.csrfToken); assert.equal(response.status, 200);
  const json = await response.json(); const cookie = response.headers.getSetCookie().find((cookie) => cookie.startsWith('saucelab_session='))!.split(';')[0]!;
  return { data, json, cookie, csrf: json.data.csrfToken as string, response };
}
before(async () => {
  env.MONGODB_URI = mongo.getUri('saucelab_auth_test');
  assert.match(env.MONGODB_URI, /^mongodb:\/\/127\.0\.0\.1:/);
  assert.equal(await connectDatabase(), true);
  server = createServer(app); await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('Missing test address'); base = `http://127.0.0.1:${address.port}`;
});
beforeEach(() => { for (const limiter of [credentialLimiter, registerLimiter, profileLimiter]) limiter.resetKey('127.0.0.1'); });
after(async () => { if (server) await new Promise<void>((done) => server.close(() => done())); await disconnectDatabase(); await mongo.stop(); if (path.startsWith(root + sep)) await rm(path, { recursive: true, force: true }); });

test('guests have no user record; account endpoints handle unavailable configuration and database safely', async () => {
  assert.equal(await UserModel.countDocuments(), 0);
  assert.equal((await call('/api/auth/me')).status, 401);
  assert.equal((await call('/api/users/me', 'PATCH', {})).status, 401);
  assert.equal((await call('/api/health')).status, 200);
  const secret = env.JWT_SECRET; env.JWT_SECRET = '';
  assert.equal((await call('/api/auth/login', 'POST', input())).status, 503); env.JWT_SECRET = secret;
  const uri = env.MONGODB_URI; env.MONGODB_URI = '';
  assert.equal((await call('/api/auth/register', 'POST', input())).status, 503); env.MONGODB_URI = uri;
});
test('personal registration normalizes email, salts Argon2id hashes, sets an expiring HttpOnly cookie and hides internals', async () => {
  const first = await register({ email: '  NORMALIZED@example.invalid  ' });
  assert.equal(first.json.data.user.email, 'normalized@example.invalid');
  assert.deepEqual(Object.keys(first.json.data.user).sort(), ['accountType', 'email', 'emailVerified', 'emailVerifiedAt', 'id', 'name', 'preferredLanguage', 'restaurant']);
  assert.equal(first.response.headers.get('cache-control'), 'no-store');
  const cookie = first.response.headers.get('set-cookie')!;
  assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Lax/); assert.match(cookie, /Max-Age=86400/); assert.doesNotMatch(cookie, /Secure/);
  const stored = await UserModel.findOne({ userId: first.json.data.user.id }).select('+passwordHash').orFail();
  assert.match(stored.passwordHash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/); assert.equal(await argon2.verify(stored.passwordHash, password), true);
  const second = await register(); const other = await UserModel.findOne({ userId: second.json.data.user.id }).select('+passwordHash').orFail(); assert.notEqual(stored.passwordHash, other.passwordHash);
  assert.equal((await UserModel.findOne({ userId: stored.userId }).orFail()).passwordHash, undefined);
  assert.equal('passwordHash' in stored.toJSON(), false); assert.equal('sessions' in stored.toJSON(), false);
  const restored = await call('/api/auth/me', 'GET', undefined, first.cookie); assert.equal(restored.status, 200); assert.deepEqual((await restored.json()).data, first.json.data);
});
test('restaurant fields, confirmation, password limits, unique emails and mass assignment are validated', async () => {
  for (const extra of [{ accountType: 'admin' }, { accountType: 'restaurant' }, { confirmPassword: 'different-password42' }, { password: 'short', confirmPassword: 'short' }]) assert.equal((await call('/api/auth/register', 'POST', input(extra))).status, 400);
  registerLimiter.resetKey('127.0.0.1');
  assert.equal((await call('/api/auth/register', 'POST', input({ role: 'admin' }))).status, 400);
  const restaurant = await register({ accountType: 'restaurant', restaurant: business }); assert.deepEqual(restaurant.json.data.user.restaurant, business);
  const duplicate = await call('/api/auth/register', 'POST', input({ email: restaurant.data.email.toUpperCase() })); assert.equal(duplicate.status, 409); assert.equal((await duplicate.json()).error.code, 'REGISTRATION_UNAVAILABLE');
});
test('login errors are generic; logout revokes only the current JWT and replay/tampering/expiry fail', async () => {
  const account = await register();
  for (const email of [account.data.email, 'unknown@example.invalid']) { const r = await call('/api/auth/login', 'POST', { email, password: 'wrong-password42' }); assert.equal(r.status, 401); assert.equal((await r.json()).error.code, 'INVALID_CREDENTIALS'); }
  const login = await call('/api/auth/login', 'POST', { email: account.data.email, password }); assert.equal(login.status, 200);
  const secondCookie = login.headers.getSetCookie().find((item)=>item.startsWith('saucelab_session='))!.split(';')[0]!;
  assert.equal((await call('/api/auth/logout', 'POST', {}, account.cookie, account.csrf)).status, 200);
  assert.equal((await call('/api/auth/me', 'GET', undefined, account.cookie)).status, 401);
  assert.equal((await call('/api/auth/me', 'GET', undefined, secondCookie)).status, 200);
  assert.equal((await call('/api/auth/me', 'GET', undefined, secondCookie + 'tampered')).status, 401);
  const expired = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(account.json.data.user.id).setJti(randomBytes(32).toString('base64url')).setIssuer('saucelab').setAudience('saucelab-web').setIssuedAt(1).setExpirationTime(2).sign(new TextEncoder().encode(env.JWT_SECRET));
  assert.equal((await call('/api/auth/me', 'GET', undefined, `saucelab_session=${expired}`)).status, 401);
});
test('CSRF, exact origin and JSON protection guard profile updates; personal upgrades require complete business information', async () => {
  const account = await register(); const profile = { name: 'Updated Fixture', accountType: 'personal', preferredLanguage: 'ar', restaurant: null };
  for (const csrf of ['', 'incorrect', '\u00e9'.repeat(43)]) { const r = await call('/api/users/me', 'PATCH', profile, account.cookie, csrf); assert.equal(r.status, 403); assert.equal((await r.json()).error.code, 'CSRF_INVALID'); }
  assert.equal((await call('/api/users/me', 'PATCH', profile, account.cookie, account.csrf, { Origin: 'https://untrusted.example' })).status, 403);
  assert.equal((await call('/api/auth/login', 'POST', {}, '', '', { Origin: 'null' })).status, 403);
  assert.equal((await call('/api/auth/login', 'POST', {}, '', '', { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await call('/api/users/me', 'PATCH', { ...profile, userId: 'someone-else', email: 'other@example.invalid' }, account.cookie, account.csrf)).status, 400);
  assert.equal((await call('/api/users/me', 'PATCH', { ...profile, accountType: 'restaurant' }, account.cookie, account.csrf)).status, 400);
  const updated = await call('/api/users/me', 'PATCH', { ...profile, accountType: 'restaurant', restaurant: business }, account.cookie, account.csrf); assert.equal(updated.status, 200); assert.equal((await updated.json()).data.user.preferredLanguage, 'ar');
  const restored = await call('/api/auth/me', 'GET', undefined, account.cookie); assert.equal((await restored.json()).data.user.name, 'Updated Fixture');
  assert.equal((await call('/api/users/me', 'PATCH', profile, account.cookie, account.csrf)).status, 400);
});
test('password changes require the current password and revoke all device sessions', async () => {
  const account = await register(); const login = await call('/api/auth/login', 'POST', { email: account.data.email, password }); const otherCookie = login.headers.getSetCookie().find((item)=>item.startsWith('saucelab_session='))!.split(';')[0]!;
  const next = 'A-new-isolated-password42!';
  assert.equal((await call('/api/users/me/password', 'PATCH', { currentPassword: 'wrong-password42', password: next, confirmPassword: next }, account.cookie, account.csrf)).status, 401);
  const change = await call('/api/users/me/password', 'PATCH', { currentPassword: password, password: next, confirmPassword: next }, account.cookie, account.csrf); assert.equal(change.status, 200); assert.match(change.headers.get('set-cookie')!, /Expires=Thu, 01 Jan 1970/);
  for (const cookie of [account.cookie, otherCookie]) assert.equal((await call('/api/auth/me', 'GET', undefined, cookie)).status, 401);
  assert.equal((await call('/api/auth/login', 'POST', { email: account.data.email, password })).status, 401);
  assert.equal((await call('/api/auth/login', 'POST', { email: account.data.email, password: next })).status, 200);
});
test('sessions are bounded and production cookies enforce Secure, HttpOnly, host prefix and SameSite', async () => {
  const account = await register();
  for (let index = 0; index < 5; index++) assert.equal((await call('/api/auth/login', 'POST', { email: account.data.email, password })).status, 200);
  assert.equal((await UserModel.findOne({ userId: account.json.data.user.id }).orFail()).sessions.length, 5);
  assert.equal((await call('/api/auth/me', 'GET', undefined, account.cookie)).status, 401);
  env.NODE_ENV = 'production';
  try {
    assert.equal(sessionCookieName(), '__Host-saucelab_session'); assert.deepEqual(sessionCookieOptions(), { httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
    const login = await call('/api/auth/login', 'POST', { email: account.data.email, password }); const cookie=login.headers.getSetCookie().find((item)=>item.startsWith('__Host-saucelab_session=')); assert.equal(Boolean(cookie),true); assert.equal(cookie?.includes('; Secure;'),true);
  } finally { env.NODE_ENV = 'test'; }
});
test('credential and registration rate limits reject excess requests with safe machine codes', async () => {
  for (let index = 0; index < 15; index++) assert.equal((await call('/api/auth/login', 'POST', { email: 'rate@example.invalid', password: 'incorrect-password42' })).status, 401);
  const response = await call('/api/auth/login', 'POST', { email: 'rate@example.invalid', password: 'incorrect-password42' }); assert.equal(response.status, 429); assert.equal((await response.json()).error.code, 'AUTH_RATE_LIMITED');
  credentialLimiter.resetKey('127.0.0.1');
  for (let index = 0; index < 5; index++) assert.equal((await call('/api/auth/register', 'POST', {})).status, 400);
  assert.equal((await call('/api/auth/register', 'POST', {})).status, 429);
});
