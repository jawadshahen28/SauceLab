import { z } from 'zod';
import { languageSchema } from './auth.js';
import { ingredientKey, totalWeight, totalWeightUnits, LAB_LIMITS, type MixtureEntry } from './mixture.js';
import { entriesSchema, priceInputSchema, packagePriceSchema, currencySchema } from './analysis/types.js';
import { nutritionRequestSchema, analyzeNutrition } from './analysis/nutritionEngine.js';
import { analyzeMixture } from './analysis/flavorEngine.js';
import { proposedSupportingIngredients } from './labVisuals.js';
import type { Product } from './contracts.js';
import { developmentSchema, productionSchema, restaurantCalculation } from './development.js';
import { defaultProfiles } from './analysis/profiles.js';

const boundedText = (max: number) => z.string().trim().min(1).max(max);
const planningGrams = nutritionRequestSchema.shape.servingGrams.removeDefault();
export const restaurantIntentSchema = z.object({
  budget: z.object({ amount: packagePriceSchema, currency: currencySchema }).strict().nullable(),
  servingGrams: planningGrams, targetBatchGrams: planningGrams,
  servings: z.number().int().min(1).max(1_000_000).nullable()
}).strict();
export const conversationTurnSchema = z.object({ role: z.enum(['user', 'assistant']), content: boundedText(6000) }).strict();
export const assistantRequestSchema = z.object({
  version: z.literal(1), message: boundedText(2000),
  history: z.array(conversationTurnSchema).max(16),
  entries: entriesSchema, prices: z.array(priceInputSchema).max(LAB_LIMITS.maxIngredients),
  language: languageSchema, accountMode: z.enum(['guest', 'personal', 'restaurant']),
  nutrition: nutritionRequestSchema.omit({ entries: true }), restaurant: restaurantIntentSchema,
  externalProcessingConsent: z.boolean().default(false), sharePurchaseData: z.boolean().default(false),
  mixtureState: z.enum(['empty', 'unmixed', 'mixed', 'needs-remixing']).default('unmixed')
  , development: developmentSchema.optional()
}).strict().superRefine((input, ctx) => {
  if (input.history.reduce((sum, turn) => sum + turn.content.length, 0) > 16000) ctx.addIssue({ code: 'custom', path: ['history'], message: 'Conversation is too long' });
  if (new Set(input.prices.map(ingredientKey)).size !== input.prices.length) ctx.addIssue({ code: 'custom', path: ['prices'], message: 'Duplicate purchase price' });
  if (!input.sharePurchaseData && (input.prices.length || input.restaurant.budget)) ctx.addIssue({ code: 'custom', path: ['prices'], message: 'Purchase data requires explicit permission' });
  if(!input.sharePurchaseData&&(input.development?.maxCost!==null&&input.development?.maxCost!==undefined||input.development?.maxServingCost!==null&&input.development?.maxServingCost!==undefined))ctx.addIssue({code:'custom',path:['development'],message:'Budget requires permission'});
});
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;
export type RestaurantIntent = z.infer<typeof restaurantIntentSchema>;
export const recipeProposalSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/), name: boundedText(120), description: boundedText(1200),
  entries: entriesSchema.min(1), totalGrams: z.number().finite().min(.01).max(LAB_LIMITS.maxTotalGrams),
  steps: z.array(boundedText(500)).min(1).max(12)
  ,operation:z.enum(['new-batch','additive']).optional(),baseEntries:entriesSchema.optional(),pairing:boundedText(200).optional(),reasoning:boundedText(1000).optional(),direction:boundedText(500).optional()
}).strict().refine((proposal) => { try { return Math.abs(proposal.totalGrams * 100 - totalWeightUnits(proposal.entries)) < 1e-6; } catch { return false; } }, { path: ['totalGrams'], message: 'Recipe total does not match its ingredients' });
export type RecipeProposal = z.infer<typeof recipeProposalSchema>;
export const assistantReplySchema = z.object({
  message: boundedText(6000), proposals: z.array(recipeProposalSchema).max(3), production:productionSchema.optional()
}).strict().refine((reply) => new Set(reply.proposals.map(p => p.id)).size === reply.proposals.length);
export type AssistantReply = z.infer<typeof assistantReplySchema>;
export const assistantResponseSchema = z.object({ data: assistantReplySchema }).strict();
export const assistantStatusSchema = z.object({ data: z.object({ configured: z.boolean(), provider: z.string().max(80).nullable() }).strict() }).strict();
export class AssistantValidationError extends Error {
  constructor(public readonly code: 'invalidProposal' | 'unknownIngredient' | 'invalidContext') { super(code); }
}
export function validateRecipeEntries(input: unknown, available: ReadonlySet<string>): MixtureEntry[] {
  const parsed = entriesSchema.min(1).safeParse(input);
  if (!parsed.success) throw new AssistantValidationError('invalidProposal');
  if (parsed.data.some(entry => !available.has(ingredientKey(entry)))) throw new AssistantValidationError('unknownIngredient');
  return parsed.data;
}
export function validateRecipeProposal(input: unknown, available: ReadonlySet<string>): RecipeProposal {
  const parsed = recipeProposalSchema.safeParse(input);
  if (!parsed.success) throw new AssistantValidationError('invalidProposal');
  validateRecipeEntries(parsed.data.entries, available);
  return parsed.data;
}
export function validateAssistantReply(input: unknown, available: ReadonlySet<string>): AssistantReply {
  const parsed = assistantReplySchema.safeParse(input);
  if (!parsed.success) throw new AssistantValidationError('invalidProposal');
  parsed.data.proposals.forEach(proposal => validateRecipeProposal(proposal, available));
  return parsed.data;
}

/** Whitelisted culinary context; never accepts or copies an AuthUser/profile/environment. */
export function buildAssistantContext(input: AssistantRequest, products: readonly Product[], accountMode: AssistantRequest['accountMode'] = input.accountMode) {
  const request = assistantRequestSchema.parse(input);
  const active = products.filter(product => product.isActive);
  const available = new Set([...active.map(product => `progress-product:${product.id}`), ...proposedSupportingIngredients.map(item => `supporting-ingredient:${item.id}`)]);
  if (request.entries.some(entry => !available.has(ingredientKey(entry))) || request.prices.some(price => !available.has(ingredientKey(price)))) throw new AssistantValidationError('invalidContext');
  const data = active.map(({ id, ingredientLabels, nutritionData }) => ({ id, ingredientLabels, nutritionData }));
  const keys = new Set(request.entries.map(ingredientKey));
  const flavor = analyzeMixture({ entries: request.entries, prices: request.prices.filter(price => keys.has(ingredientKey(price))) }, { products: data });
  const nutrition = analyzeNutrition({ entries: request.entries, ...request.nutrition }, data);
  return {
    version: 1 as const, language: request.language, accountMode,
    mixture: { entries: request.entries, totalGrams: totalWeight(request.entries), state: request.mixtureState },
    catalog: {
      products: active.map(({ id, names, brand, category, netWeightGrams, pairings, ingredientLabels, nutritionData, allergens }) => ({ id, names, brand, category, netWeightGrams, pairings, ingredientLabels, nutritionData, allergens })),
      supporting: proposedSupportingIngredients.map(({ id, nameKey, category }) => ({ id, nameKey, category, status: 'proposed' as const })),
      profiles:defaultProfiles.map(p=>({ingredientId:p.ingredientId,sourceType:p.sourceType,version:p.version,sensory:Object.fromEntries(Object.entries(p.sensory).map(([k,v])=>[k,{value:v.value,provenance:v.provenance.sourceType,uncertainty:v.uncertainty}]))}))
    },
    analysis: { flavor, nutrition, allergens: flavor.allergens },
    purchasePrices: request.prices, restaurant: request.restaurant, development:request.development,
    production:request.entries.length&&(request.restaurant.targetBatchGrams||request.restaurant.servings)?restaurantCalculation(request.entries,request.prices,{batchGrams:request.restaurant.targetBatchGrams??1000,servingGrams:request.restaurant.servingGrams??30,servings:request.restaurant.servings??1,dailyOrders:request.restaurant.servings??0,days:30}):null
  };
}
export type AssistantContext = ReturnType<typeof buildAssistantContext>;
