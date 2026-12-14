import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { spawnSync } from 'node:child_process';

// Override credentials before importing configuration; these tests never use live services.
process.env.NODE_ENV = 'development';
process.env.CLIENT_URL = 'http://localhost:5173';
for (const name of ['MONGODB_URI', 'JWT_SECRET', 'EMAIL_VERIFICATION_SECRET', 'EMAIL_PROVIDER', 'BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'GEMINI_API_KEY', 'GEMINI_MODEL']) process.env[name] = '';

const tunnelOrigin = 'https://beautiful-dates-mind-coal.trycloudflare.com';
const { app } = await import('../src/app.js');
let server: Server;
let base: string;

before(async () => {
  server = createServer(app);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing isolated test address');
  base = `http://127.0.0.1:${address.port}`;
});
after(async () => { if (server) await new Promise<void>((done) => server.close(() => done())); });

const malformedChat = (origin: string, fetchSite = 'same-origin') => fetch(`${base}/api/ai/chat`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', 'Sec-Fetch-Site': fetchSite },
  body: '{}'
});

test('development tunnel and local origins retain exact CORS and mutation access', async () => {
  for (const origin of [tunnelOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173']) {
    const health = await fetch(`${base}/api/health`, { headers: { Origin: origin } });
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok', service: 'SauceLab API' });
    assert.equal(health.headers.get('access-control-allow-origin'), origin);
    assert.equal(health.headers.get('access-control-allow-credentials'), 'true');

    // Schema rejection proves trustedMutation passed without invoking AI, DB or email.
    const mutation = await malformedChat(origin);
    assert.equal(mutation.status, 400);
    assert.equal((await mutation.json()).error.code, 'AI_INVALID_REQUEST');
    assert.equal(mutation.headers.get('set-cookie'), null);
  }
});

test('tunnel allowance rejects other hosts, schemes and cross-site mutations', async () => {
  for (const origin of [
    'https://different-tunnel.trycloudflare.com',
    'https://lifetime-residential-governance-substantial.trycloudflare.com',
    'https://child.beautiful-dates-mind-coal.trycloudflare.com',
    'https://beautiful-dates-mind-coal.trycloudflare.com.untrusted.example',
    'http://beautiful-dates-mind-coal.trycloudflare.com',
    'https://untrusted.example'
  ]) {
    const response = await malformedChat(origin);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, 'ORIGIN_NOT_ALLOWED');
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  }
  const crossSite = await malformedChat(tunnelOrigin, 'cross-site');
  assert.equal(crossSite.status, 403);
  assert.equal((await crossSite.json()).error.code, 'ORIGIN_NOT_ALLOWED');
});

test('temporary development tunnel is not trusted in production', () => {
  const originModule = new URL('../src/config/origin.ts', import.meta.url).href;
  const script = `
    const { isTrustedClientOrigin } = await import(${JSON.stringify(originModule)});
    if (isTrustedClientOrigin(${JSON.stringify(tunnelOrigin)})) throw new Error('Development tunnel trusted in production');
    if (!isTrustedClientOrigin('http://localhost:5173')) throw new Error('Configured client origin rejected');
  `;
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', script], {
    env: { ...process.env, NODE_ENV: 'production' },
    encoding: 'utf8',
    timeout: 15_000,
    windowsHide: true
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
});


test('HTTPS tunnel supports isolated registration, verification, login and revocable CSRF-protected sessions', async () => {
  const { randomBytes } = await import('node:crypto');
  const { resolve } = await import('node:path');
  const { MongoMemoryServer } = await import('mongodb-memory-server-core');
  const { env } = await import('../src/config/env.js');
  const { connectDatabase, disconnectDatabase } = await import('../src/config/database.js');
  const { testInbox } = await import('./emailFixture.js');
  const { setEmailProviderForTests } = await import('../src/services/email/EmailService.js');
  const { credentialLimiter, registerLimiter } = await import('../src/routes/auth.js');
  const mongo = await MongoMemoryServer.create({ binary: { downloadDir: resolve('../.cache/mongodb-binaries') }, instance: { ip: '127.0.0.1', dbName: 'saucelab_tunnel_isolated' } });
  try {
    env.MONGODB_URI = mongo.getUri();
    assert.ok(env.MONGODB_URI.startsWith('mongodb://127.0.0.1:'));
    env.JWT_SECRET = randomBytes(48).toString('base64url');
    env.EMAIL_VERIFICATION_SECRET = randomBytes(48).toString('base64url');
    const inbox = testInbox();
    env.NODE_ENV = 'test'; setEmailProviderForTests(inbox.provider); env.NODE_ENV = 'development';
    assert.equal(await connectDatabase(), true);
    credentialLimiter.resetKey('127.0.0.1'); registerLimiter.resetKey('127.0.0.1');
    const request = (path: string, method = 'GET', body?: unknown, cookie = '', csrf = '') => fetch(base + path, { method, headers: { Origin: tunnelOrigin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const input = { name: 'Isolated Tunnel Fixture', email: 'tunnel-fixture@example.invalid', password: 'Isolated-tunnel-Password42!', confirmPassword: 'Isolated-tunnel-Password42!', accountType: 'personal', preferredLanguage: 'en', restaurant: null };
    const registration = await request('/api/auth/register', 'POST', input);
    assert.equal(registration.status, 202);
    const pending = (await registration.json()).data;
    const pendingCookie = registration.headers.getSetCookie().find(c => c.startsWith('saucelab_pending='))!.split(';')[0]!;
    const verification = await request('/api/auth/verify-email', 'POST', { code: inbox.code(input.email) }, pendingCookie, pending.csrfToken);
    assert.equal(verification.status, 200);
    const login = await request('/api/auth/login', 'POST', { email: input.email, password: input.password });
    assert.equal(login.status, 200);
    assert.equal(login.headers.get('access-control-allow-origin'), tunnelOrigin);
    const session = (await login.json()).data;
    const cookieHeader = login.headers.getSetCookie().find(c => c.startsWith('saucelab_session='))!;
    assert.match(cookieHeader, /HttpOnly/); assert.match(cookieHeader, /SameSite=Lax/); assert.doesNotMatch(cookieHeader, /Domain=/);
    const cookie = cookieHeader.split(';')[0]!;
    assert.equal((await request('/api/auth/me', 'GET', undefined, cookie)).status, 200);
    assert.equal((await request('/api/auth/logout', 'POST', {}, cookie)).status, 403);
    assert.equal((await request('/api/auth/logout', 'POST', {}, cookie, session.csrfToken)).status, 200);
    assert.equal((await request('/api/auth/me', 'GET', undefined, cookie)).status, 401);
  } finally { await disconnectDatabase(); await mongo.stop(); }
});
