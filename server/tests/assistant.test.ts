import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AssistantRequest } from '@saucelab/shared';
const fixtureRequest: AssistantRequest = { version: 1, message: 'Isolated API fixture', history: [], entries: [], prices: [], language: 'en', accountMode: 'guest', externalProcessingConsent: true, sharePurchaseData: false, mixtureState: 'empty', nutrition: { mode: 'label-only', servingGrams: 30, batchGrams: 1000 }, restaurant: { budget: null, servingGrams: null, targetBatchGrams: null, servings: null } };

// Override every credential before importing app/config; no live DB or email provider.
process.env.NODE_ENV = 'test'; process.env.MONGODB_URI = ''; process.env.JWT_SECRET = ''; process.env.EMAIL_VERIFICATION_SECRET = '';
process.env.EMAIL_PROVIDER = ''; process.env.BREVO_API_KEY = ''; process.env.BREVO_SENDER_EMAIL = ''; process.env.GEMINI_API_KEY = ''; process.env.CLIENT_URL = 'http://localhost:5173';
const { app } = await import('../src/app.js');
let server: Server, base: string;
before(async () => { server = createServer(app); await new Promise<void>(done => server.listen(0, '127.0.0.1', done)); const address = server.address(); if (!address || typeof address === 'string') throw new Error('Missing local port'); base = `http://127.0.0.1:${address.port}`; });
after(async () => { await new Promise<void>(done => server.close(() => done())); });
const post = (input: unknown, origin = 'http://localhost:5173') => fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
test('status and explicit chat are safely unconfigured without cookies, database or provider', async () => {
  const status = await fetch(`${base}/api/ai/status`); assert.equal(status.status, 200); assert.equal(status.headers.get('cache-control'), 'no-store'); assert.deepEqual(await status.json(), { data: { configured: false, provider: null } });
  const response = await post(fixtureRequest); assert.equal(response.status, 503); assert.equal(response.headers.get('set-cookie'), null); assert.equal(response.headers.get('cache-control'), 'no-store'); assert.deepEqual(await response.json(), { error: { code: 'AI_NOT_CONFIGURED', message: 'Assistant service unavailable' } });
});
test('malformed, forged-analysis and oversized-message requests reject before service invocation', async () => {
  for (const input of [{}, { ...fixtureRequest, message: 'a'.repeat(2001) }, { ...fixtureRequest, analysis: { sweetness: 10 } }, { ...fixtureRequest, email: 'fixture@example.test' }]) assert.equal((await post(input)).status, 400);
});
test('assistant retains exact origin, JSON and payload protections', async () => {
  assert.equal((await post(fixtureRequest, 'https://untrusted.example')).status, 403);
  assert.equal((await fetch(`${base}/api/ai/chat`, { method: 'POST', headers: { Origin: 'http://localhost:5173' }, body: 'text' })).status, 415);
  assert.equal((await post({ ...fixtureRequest, message: 'a'.repeat(110000) })).status, 413);
});
test('manual analysis and exact liveness remain usable when AI is unconfigured', async () => {
  assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), { status: 'ok', service: 'SauceLab API' });
  const response = await fetch(`${base}/api/analysis/mixture`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entries: [] }) }); assert.equal(response.status, 200);
});
