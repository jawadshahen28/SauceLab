import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { buildAssistantContext, assistantRequestSchema, seedProducts, type AssistantReply } from '@saucelab/shared';
// No imported production module sees real credentials; transports below are injected.
process.env.NODE_ENV = 'test'; process.env.GEMINI_API_KEY = ''; process.env.MONGODB_URI = ''; process.env.JWT_SECRET = ''; process.env.EMAIL_VERIFICATION_SECRET = '';
process.env.EMAIL_PROVIDER = ''; process.env.BREVO_API_KEY = ''; process.env.BREVO_SENDER_EMAIL = ''; process.env.CLIENT_URL = 'http://localhost:5173';
const { createGeminiProvider, geminiRequestBody, DEFAULT_GEMINI_MODEL, validateProviderNarrative } = await import('../src/ai/providers/gemini.js');
const { createAssistantService } = await import('../src/ai/engine/assistant.js');
const { AIServiceError } = await import('../src/ai/providers/unconfigured.js');
const { createAssistantHandlers } = await import('../src/controllers/assistant.js');
const { errorHandler } = await import('../src/middleware/errors.js');
const { trustedMutation } = await import('../src/middleware/auth.js');
const request = assistantRequestSchema.parse({ version: 1, message: 'Create exactly 100g.', history: [], entries: [], prices: [], language: 'en', accountMode: 'guest', externalProcessingConsent: true, sharePurchaseData: false, mixtureState: 'empty', nutrition: { mode: 'label-only', servingGrams: 30, batchGrams: 1000 }, restaurant: { budget: null, servingGrams: null, targetBatchGrams: null, servings: null } });
const context = buildAssistantContext(request, seedProducts, 'guest');
const reply: AssistantReply = { message: 'A new, untested batch.', proposals: [{ id: 'test-burger', name: 'Test fixture', description: 'Isolated recipe.', totalGrams: 100, entries: [{ sourceType: 'progress-product', ingredientId: 'mayonnaise', grams: 70 }, { sourceType: 'progress-product', ingredientId: 'ketchup', grams: 30 }], steps: ['Measure and combine.', 'Mix before tasting.'] }] };
const response = (value: unknown = reply) => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(value) }] } }] });
const rejects = (code: string) => (error: unknown) => error instanceof AIServiceError && error.code === code && !error.message.includes('secret-fixture');

test('REST request uses server-only key header, real role history, bounded structured JSON and no paid tools', async () => {
  let count = 0;
  const provider = createGeminiProvider({ apiKey: 'secret-fixture', fetch: async (url, init) => {
    count++; assert.equal(url, `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_MODEL}:generateContent`);
    assert.equal(new Headers(init?.headers).get('x-goog-api-key'), 'secret-fixture');
    const body = JSON.parse(String(init?.body)); assert.equal(JSON.stringify(body).includes('secret-fixture'), false);
    assert.equal(body.generationConfig.maxOutputTokens, 4096); assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.equal(body.generationConfig.responseJsonSchema.properties.proposals.items.additionalProperties, false);
    assert.equal(body.tools, undefined); assert.equal(body.cachedContent, undefined);
    assert.equal(body.contents[0].role, 'user'); assert.equal(body.contents[1].role, 'model');
    return response();
  } });
  assert.deepEqual(await provider.respond({ request: { ...request, history: [{ role: 'user', content: 'Earlier question' }, { role: 'assistant', content: 'Earlier answer' }] }, context }, AbortSignal.timeout(1000)), reply);
  assert.equal(count, 1);
});

test('English Arabic and Turkish contexts preserve actual IDs, uncertainty and new-batch physical limitations', () => {
  for (const language of ['en', 'ar', 'tr'] as const) {
    const input = { ...request, language, mixtureState: 'mixed' as const, entries: [{ sourceType: 'progress-product' as const, ingredientId: 'mayonnaise', grams: 100 }] };
    const body = geminiRequestBody(input, buildAssistantContext(input, seedProducts));
    const payload = JSON.parse(body.contents.at(-1)!.parts[0]!.text);
    assert.equal(payload.culinaryContext.language, language); assert.equal(payload.culinaryContext.mixture.state, 'mixed'); assert.equal(payload.culinaryContext.mixture.totalGrams, 100);
    assert.equal(payload.culinaryContext.catalog.products.length, 10); assert.ok(payload.culinaryContext.analysis.allergens.unknown.length);
    assert.match(body.systemInstruction.parts[0]!.text, /blended ingredients cannot be removed/);
  }
});

test('missing key and models outside free allowlist never contact any provider or fallback', async () => {
  let calls = 0;
  for (const [apiKey, model, code] of [['', DEFAULT_GEMINI_MODEL, 'AI_NOT_CONFIGURED'], ['secret-fixture', 'gemini-pro-paid', 'AI_MODEL_UNSUPPORTED']]) {
    const provider = createGeminiProvider({ apiKey: apiKey!, model: model!, fetch: async () => { calls++; return response(); } });
    assert.equal(provider.configured, false); await assert.rejects(provider.respond({ request, context }, AbortSignal.timeout(1000)), rejects(code!));
  }
  assert.equal(calls, 0);
});

test('invalid key, unsupported model and quota errors are sanitized and never automatically retried', async () => {
  for (const [status, reason, code] of [[400, 'API_KEY_INVALID', 'AI_INVALID_KEY'], [403, '', 'AI_INVALID_KEY'], [404, '', 'AI_MODEL_UNSUPPORTED'], [429, '', 'AI_QUOTA_EXCEEDED']] as const) {
    let calls = 0;
    const provider = createGeminiProvider({ apiKey: 'secret-fixture', fetch: async () => { calls++; return Response.json({ error: { message: 'secret-fixture', details: [{ reason }] } }, { status }); } });
    await assert.rejects(provider.respond({ request, context }, AbortSignal.timeout(1000)), rejects(code)); assert.equal(calls, 1);
  }
});

test('explicit transient failure retries once with same model; repeated failure is bounded', async () => {
  for (const recover of [true, false]) {
    let calls = 0;
    const provider = createGeminiProvider({ apiKey: 'secret-fixture', retryDelayMs: 1, fetch: async () => { calls++; return calls === 2 && recover ? response() : Response.json({ error: { message: 'private upstream details' } }, { status: 503 }); } });
    if (recover) assert.deepEqual(await provider.respond({ request, context }, AbortSignal.timeout(1000)), reply);
    else await assert.rejects(provider.respond({ request, context }, AbortSignal.timeout(1000)), rejects('AI_UNAVAILABLE'));
    assert.equal(calls, 2);
  }
});

test('a slow transient 503 can complete before the per-attempt deadline and recover once', async () => {
  let calls = 0;
  const provider = createGeminiProvider({ apiKey: 'secret-fixture', attemptTimeoutMs: 150, retryDelayMs: 1,
    fetch: async () => {
      calls++;
      await new Promise(resolve => setTimeout(resolve, 40));
      return calls === 1 ? Response.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 }) : response();
    } });
  assert.deepEqual(await provider.respond({ request, context }, AbortSignal.timeout(500)), reply);
  assert.equal(calls, 2);
});

test('timeout, abort and network failures never leak diagnostics or trigger blind retries', async () => {
  let calls = 0;
  const provider = createGeminiProvider({ apiKey: 'secret-fixture', attemptTimeoutMs: 5, fetch: async (_url, init) => { calls++; await new Promise<void>((_resolve, reject) => { init!.signal!.addEventListener('abort', () => reject(new Error('secret-fixture')), { once: true }); }); return response(); } });
  // Keep a local timer alive because AbortSignal.timeout is unref'ed by Node.
  const alive = setTimeout(() => undefined, 1000);
  try { await assert.rejects(provider.respond({ request, context }, AbortSignal.timeout(1000)), rejects('AI_TIMEOUT')); } finally { clearTimeout(alive); }
  assert.equal(calls, 1);
  const network = createGeminiProvider({ apiKey: 'secret-fixture', fetch: async () => { throw new Error('secret-fixture'); } });
  await assert.rejects(network.respond({ request, context }, AbortSignal.timeout(1000)), rejects('AI_UNAVAILABLE'));
});

test('blocked, truncated, malformed, oversized and executable provider content is rejected', async () => {
  for (const make of [() => Response.json({ promptFeedback: { blockReason: 'SAFETY' } }), () => Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{}' }] } }] }), () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ functionCall: { name: 'execute' } }] } }] }), () => new Response('not JSON'), () => new Response('a'.repeat(128001))]) {
    const provider = createGeminiProvider({ apiKey: 'secret-fixture', fetch: async () => make() });
    await assert.rejects(provider.respond({ request, context }, AbortSignal.timeout(1000)), rejects('AI_INVALID_RESPONSE'));
  }
});

test('consent is enforced before context/provider work, and purchase data is excluded without opt-in', async () => {
  let calls = 0;
  const service = createAssistantService({ id: 'isolated', configured: true, async respond() { calls++; return reply; } }, async input => { calls++; return buildAssistantContext(input, seedProducts, 'guest'); });
  await assert.rejects(service.chat({ ...request, externalProcessingConsent: false }, AbortSignal.timeout(1000)), rejects('AI_CONSENT_REQUIRED')); assert.equal(calls, 0);
  assert.equal(assistantRequestSchema.safeParse({ ...request, prices: [{ ingredientId: 'mayonnaise', sourceType: 'progress-product', packagePrice: '3.80', packageGrams: 380, currency: 'USD' }] }).success, false);
  assert.equal(assistantRequestSchema.safeParse({ ...request, restaurant: { ...request.restaurant, budget: { amount: '20', currency: 'USD' } } }).success, false);
});

test('server rejects forged actions, analysis fields, quantities, IDs and allergen/price/nutrition narrative', async () => {
  for (const invalid of [{ ...reply, action: 'execute' }, { ...reply, proposals: [{ ...reply.proposals[0], nutrition: { calories: 1 } }] }, { ...reply, proposals: [{ ...reply.proposals[0], totalGrams: 99 }] }, { ...reply, proposals: [{ ...reply.proposals[0], entries: [{ ingredientId: 'unknown', sourceType: 'progress-product', grams: 100 }] }] }, ...['100 kcal', 'USD 3.50', 'This is allergen-free.', 'هذه الصلصة خالية من مسببات الحساسية', 'Bu sos alerjensiz.'].map(message => ({ message, proposals: [] }))]) {
    const service = createAssistantService({ id: 'isolated', configured: true, async respond() { return invalid; } }, async input => buildAssistantContext(input, seedProducts, 'guest'));
    await assert.rejects(service.chat(request, AbortSignal.timeout(1000)), rejects('AI_INVALID_RESPONSE'));
  }
  assert.doesNotThrow(() => validateProviderNarrative({ message: 'Use 70 g mayonnaise in a new batch. Review calculated nutrition in SauceLab.', proposals: [] }));
});

async function withEndpoint(service: ReturnType<typeof createAssistantService>, run: (post: (value: unknown) => Promise<Response>) => Promise<void>) {
  const app = express(); app.use(express.json({ limit: '100kb' }));
  app.post('/chat', trustedMutation, createAssistantHandlers(service, async () => 'guest').chat); app.use(errorHandler);
  const server = createServer(app); await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  try { await run(value => fetch(`http://127.0.0.1:${port}/chat`, { method: 'POST', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' }, body: JSON.stringify(value) })); }
  finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
}

test('configured endpoint requires consent and derives account context without forwarding client role claims', async () => {
  let calls = 0;
  const service = createAssistantService({ id: 'isolated', configured: true, async respond({ request, context }) { calls++; assert.equal(request.accountMode, 'guest'); assert.equal(context.accountMode, 'guest'); return reply; } }, async (input, _signal, mode) => buildAssistantContext(input, seedProducts, mode));
  await withEndpoint(service, async post => {
    const denied = await post({ ...request, externalProcessingConsent: false }); assert.equal(denied.status, 403); assert.equal(calls, 0);
    const allowed = await post({ ...request, accountMode: 'restaurant' }); assert.equal(allowed.status, 200); assert.equal(calls, 1); assert.equal(allowed.headers.get('cache-control'), 'no-store');
  });
});

test('endpoint blocks in-flight duplicates and excess concurrency, then releases the guard', async () => {
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }); let entered = 0;
  const service = createAssistantService({ id: 'isolated', configured: true, async respond() { entered++; await gate; return reply; } }, async input => buildAssistantContext(input, seedProducts));
  await withEndpoint(service, async post => {
    const first = post(request);
    for (let index = 0; entered < 1 && index < 1000; index++) await new Promise(resolve => setTimeout(resolve, 1)); assert.equal(entered, 1);
    assert.equal((await post(request)).status, 409);
    const second = post({ ...request, message: 'Second distinct request' });
    for (let index = 0; entered < 2 && index < 1000; index++) await new Promise(resolve => setTimeout(resolve, 1)); assert.equal(entered, 2);
    assert.equal((await post({ ...request, message: 'Third distinct request' })).status, 503);
    release(); assert.equal((await first).status, 200); assert.equal((await second).status, 200); assert.equal((await post(request)).status, 200);
  });
});

test('endpoint reserves its conservative daily request budget and never escalates to paid requests', async () => {
  let calls = 0;
  const service = createAssistantService({ id: 'isolated', configured: true, async respond() { calls++; return reply; } }, async input => buildAssistantContext(input, seedProducts));
  await withEndpoint(service, async post => {
    for (let index = 0; index < 50; index++) assert.equal((await post(request)).status, 200);
    const limited = await post(request); assert.equal(limited.status, 429); assert.equal((await limited.json()).error.code, 'AI_QUOTA_EXCEEDED'); assert.equal(calls, 50);
  });
});

test('provider timeout quota and invalid-response codes retain safe HTTP mappings', async () => {
  for (const [code, status] of [['AI_TIMEOUT', 504], ['AI_QUOTA_EXCEEDED', 429], ['AI_INVALID_RESPONSE', 503]] as const) {
    const service = createAssistantService({ id: 'isolated', configured: true, async respond() { throw new AIServiceError(code); } }, async input => buildAssistantContext(input, seedProducts));
    await withEndpoint(service, async post => { const result = await post(request); assert.equal(result.status, status); assert.equal((await result.json()).error.code, code); });
  }
});
