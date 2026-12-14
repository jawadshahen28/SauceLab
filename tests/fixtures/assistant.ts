import type { AssistantRequest, RecipeProposal } from '@saucelab/shared';

/** Isolated tests only. Never imported by application code or offered as a provider response. */
export const fixtureProposal: RecipeProposal = {
  id: 'isolated-proposal', name: 'Isolated recipe fixture', description: 'Test data only; this is not an actual AI recommendation.',
  entries: [
    { ingredientId: 'barbecue', sourceType: 'progress-product', grams: 25 },
    { ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 50 },
    { ingredientId: 'mustard', sourceType: 'progress-product', grams: 20 },
    { ingredientId: 'proposed-paprika', sourceType: 'supporting-ingredient', grams: 5 }
  ], totalGrams: 100, steps: ['Combine the precisely measured ingredients.', 'Mix the sauce before evaluating it.']
};
export const fixtureRequest: AssistantRequest = {
  version: 1, message: 'Isolated test request', history: [], entries: [], prices: [], language: 'en', accountMode: 'guest',
  externalProcessingConsent: true, sharePurchaseData: false, mixtureState: 'empty',
  nutrition: { mode: 'label-only', servingGrams: 30, batchGrams: 1000 },
  restaurant: { budget: null, servingGrams: null, targetBatchGrams: null, servings: null }
};
