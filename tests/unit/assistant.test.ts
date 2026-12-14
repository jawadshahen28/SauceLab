import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assistantRequestSchema, buildAssistantContext, recipeProposalSchema, seedProducts, validateAssistantReply, validateRecipeProposal } from '@saucelab/shared';
import { fixtureProposal, fixtureRequest } from '../fixtures/assistant.js';
import { createAssistantService } from '../../server/src/ai/engine/assistant.js';
import { AIServiceError } from '../../server/src/ai/providers/unconfigured.js';

const available = new Set([...seedProducts.map(p => `progress-product:${p.id}`), 'supporting-ingredient:proposed-paprika']);
test('valid proposal accepts exact quantities and real identities; totals are checked', () => {
  assert.equal(validateRecipeProposal(fixtureProposal, available).totalGrams, 100);
  assert.equal(recipeProposalSchema.safeParse({ ...fixtureProposal, totalGrams: 99.99 }).success, false);
  assert.throws(() => validateRecipeProposal({ ...fixtureProposal, entries: [{ ingredientId: 'unknown', sourceType: 'progress-product', grams: 100 }] }, available), /unknownIngredient/);
  assert.throws(() => validateRecipeProposal({ ...fixtureProposal, entries: [{ ingredientId: 'barbecue', sourceType: 'supporting-ingredient', grams: 100 }] }, available), /unknownIngredient/);
});
test('negative, zero, over-limit, precision, duplicate, empty and excessive proposals are rejected', () => {
  for (const grams of [-1, 0, .001, 5000.01, Infinity, NaN]) assert.equal(recipeProposalSchema.safeParse({ ...fixtureProposal, entries: [{ ingredientId: 'barbecue', sourceType: 'progress-product', grams }], totalGrams: grams }).success, false);
  for (const entries of [[], [fixtureProposal.entries[0]!, fixtureProposal.entries[0]!], Array.from({ length: 41 }, (_, i) => ({ ingredientId: `fixture-${i}`, sourceType: 'progress-product', grams: 1 }))]) assert.equal(recipeProposalSchema.safeParse({ ...fixtureProposal, entries }).success, false);
  assert.equal(recipeProposalSchema.safeParse({ ...fixtureProposal, entries: [{ ingredientId: 'barbecue', sourceType: 'progress-product', grams: 5000 }, { ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 5000 }, { ingredientId: 'mustard', sourceType: 'progress-product', grams: .01 }], totalGrams: 10000.01 }).success, false);
});
test('AI scores, allergens, cost, evidence, lab-tested claims and extra fields cannot enter a proposal', () => {
  for (const extra of [{ flavor: { sweetness: 10 } }, { cost: 0 }, { allergens: [] }, { labTested: true }, { nutrition: { kcal: 0 } }]) assert.equal(recipeProposalSchema.safeParse({ ...fixtureProposal, ...extra }).success, false);
  assert.throws(() => validateAssistantReply({ message: 'Fixture', proposals: [fixtureProposal, fixtureProposal] }, available));
});
test('culinary context preserves actual totals, exact prices, label uncertainty and restaurant goals', () => {
  const request = { ...fixtureRequest, entries: [{ ingredientId: 'mayonnaise', sourceType: 'progress-product' as const, grams: 50 }, { ingredientId: 'ketchup', sourceType: 'progress-product' as const, grams: 50 }], prices: [{ ingredientId: 'mayonnaise', sourceType: 'progress-product' as const, packagePrice: '3.80', packageGrams: 380, currency: 'USD' as const }, { ingredientId: 'ketchup', sourceType: 'progress-product' as const, packagePrice: '1.90', packageGrams: 380, currency: 'USD' as const }], restaurant: { budget: { amount: '20', currency: 'USD' as const }, servingGrams: 30, targetBatchGrams: 5000, servings: 100 } };
  const context = buildAssistantContext({ ...request, sharePurchaseData: true }, seedProducts);
  assert.equal(context.mixture.totalGrams, 100); assert.deepEqual(context.analysis.flavor.cost.total, { currency: 'USD', amount: '0.75' });
  assert.equal(context.analysis.nutrition.nutrients[0]!.labelSubtotal.recipe, 361.9);
  assert.equal(context.analysis.nutrition.nutrients[1]!.coverage.unknown, .5);
  assert.equal(context.analysis.allergens.unknown.length, 2); assert.equal(context.restaurant.targetBatchGrams, 5000);
  assert.equal(context.mixture.totalGrams, 100, 'planning goals never scale the draft');
});
test('context whitelists product data and contains no profile, email, password or credentials', () => {
  const products = seedProducts.map(p => ({ ...p, email: 'fixture-private@example.test', password: 'fixture-private-value', MONGODB_URI: 'fixture-private-uri' }));
  const context = buildAssistantContext(fixtureRequest, products);
  const encoded = JSON.stringify(context); assert.equal(encoded.includes('fixture-private'), false);
  for (const extra of [{ email: 'fixture@example.test' }, { user: {} }, { JWT_SECRET: 'fixture' }, { analysis: {} }]) assert.equal(assistantRequestSchema.safeParse({ ...fixtureRequest, ...extra }).success, false);
  assert.equal(buildAssistantContext({ ...fixtureRequest, accountMode: 'restaurant' }, products, 'guest').accountMode, 'guest');
});
test('unknown context identities, duplicate prices and excessive conversation history are rejected', () => {
  assert.throws(() => buildAssistantContext({ ...fixtureRequest, entries: [{ ingredientId: 'unknown', sourceType: 'progress-product', grams: 1 }] }, seedProducts));
  const price = { ingredientId: 'barbecue', sourceType: 'progress-product', packagePrice: '1', packageGrams: 380, currency: 'USD' };
  assert.equal(assistantRequestSchema.safeParse({ ...fixtureRequest, prices: [price, price] }).success, false);
  assert.equal(assistantRequestSchema.safeParse({ ...fixtureRequest, history: Array.from({ length: 17 }, () => ({ role: 'user', content: 'fixture' })) }).success, false);
  assert.equal(assistantRequestSchema.safeParse({ ...fixtureRequest, history: Array.from({ length: 4 }, () => ({ role: 'user', content: 'a'.repeat(6000) })) }).success, false);
});
test('default provider is honestly unavailable and never invokes a catalog factory', async () => {
  let calls = 0; const service = createAssistantService(undefined, async request => { calls++; return buildAssistantContext(request, seedProducts); });
  assert.deepEqual(service.status(), { configured: false, provider: null });
  await assert.rejects(service.chat(fixtureRequest, AbortSignal.timeout(1000)), (error: unknown) => error instanceof AIServiceError && error.code === 'AI_NOT_CONFIGURED'); assert.equal(calls, 0);
});
test('injected isolated provider receives trusted context and its output is validated', async () => {
  let received = false;
  const service = createAssistantService({ id: 'isolated-test', configured: true, async respond({ context }) { received = true; assert.equal(context.accountMode, 'guest'); return { message: 'Isolated fixture', proposals: [fixtureProposal] }; } }, async request => buildAssistantContext(request, seedProducts, 'guest'));
  assert.equal((await service.chat({ ...fixtureRequest, accountMode: 'restaurant' }, AbortSignal.timeout(1000))).proposals[0]!.totalGrams, 100); assert.equal(received, true);
  const invalid = createAssistantService({ id: 'isolated-invalid', configured: true, async respond() { return { message: 'Fixture', proposals: [{ ...fixtureProposal, totalGrams: 999 }] }; } }, async request => buildAssistantContext(request, seedProducts));
  await assert.rejects(invalid.chat(fixtureRequest, AbortSignal.timeout(1000)), (error: unknown) => error instanceof AIServiceError && error.code === 'AI_INVALID_RESPONSE');
});
