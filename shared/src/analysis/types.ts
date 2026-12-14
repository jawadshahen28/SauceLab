import { z } from 'zod';
import { LAB_LIMITS, ingredientKey, mixtureEntrySchema, totalWeight } from '../mixture.js';
import { stableId } from '../contracts.js';
import { provenanceSchema, sensoryValueSchema, sourcedSchema } from './provenance.js';

export const MODEL_VERSION = 'saucelab-flavor-1.0.0' as const;
export const PROFILE_VERSION = 'category-heuristics-1.0.0' as const;
export const sensoryDimensions = ['sweetness', 'heat', 'sourness', 'saltiness', 'smokiness', 'creaminess'] as const;
export type SensoryDimension = typeof sensoryDimensions[number];
export const dimensionSchema = z.enum(sensoryDimensions);
export const identitySchema = mixtureEntrySchema.pick({ ingredientId: true, sourceType: true });
export const entriesSchema = z.array(mixtureEntrySchema).max(LAB_LIMITS.maxIngredients)
  .refine((entries) => new Set(entries.map(ingredientKey)).size === entries.length, 'Duplicate identities')
  .refine((entries) => { try { return totalWeight(entries) <= LAB_LIMITS.maxTotalGrams; } catch { return false; } }, 'Invalid quantity or mixture total exceeded');
export const allergenDeclarationSchema = z.object({
  contains: z.array(z.string().trim().min(1).max(120)).max(40),
  mayContain: z.array(z.string().trim().min(1).max(120)).max(40),
  labelVersion: z.string().min(1).max(200), formulation: z.string().min(1).max(300)
}).strict();
export const ingredientProfileSchema = z.object({
  ...identitySchema.shape, version: z.string().min(1).max(80),
  kind: z.enum(['sauce', 'dry-spice', 'sweetener', 'acidic-liquid', 'neutral-diluent', 'liquid-extra', 'other']),
  sensory: z.record(dimensionSchema, sensoryValueSchema),
  chiliHeat: sensoryValueSchema,
  pungencyCharacter: sourcedSchema(z.enum(['chili', 'mustard', 'pepper', 'garlic', 'mixed', 'none'])),
  concentration: z.object({ factors: z.record(dimensionSchema, z.number().finite().min(1).max(4)), provenance: provenanceSchema }).strict(),
  visualColor: sourcedSchema(z.string().regex(/^#[0-9a-f]{6}$/i)),
  visualFlow: sourcedSchema(z.enum(['thick', 'medium', 'light', 'dry'])),
  allergens: sourcedSchema(allergenDeclarationSchema)
}).strict();
export type IngredientProfile = z.infer<typeof ingredientProfileSchema>;

// Fixed supported ISO 4217 currency codes; no rates or conversion are assumed.
export const currencies = ['AED','AFN','ALL','AMD','ANG','AOA','ARS','AUD','AWG','AZN','BAM','BBD','BDT','BGN','BHD','BIF','BMD','BND','BOB','BRL','BSD','BTN','BWP','BYN','BZD','CAD','CDF','CHF','CLP','CNY','COP','CRC','CUP','CVE','CZK','DJF','DKK','DOP','DZD','EGP','ERN','ETB','EUR','FJD','FKP','GBP','GEL','GHS','GIP','GMD','GNF','GTQ','GYD','HKD','HNL','HTG','HUF','IDR','ILS','INR','IQD','IRR','ISK','JMD','JOD','JPY','KES','KGS','KHR','KMF','KPW','KRW','KWD','KYD','KZT','LAK','LBP','LKR','LRD','LSL','LYD','MAD','MDL','MGA','MKD','MMK','MNT','MOP','MRU','MUR','MVR','MWK','MXN','MYR','MZN','NAD','NGN','NIO','NOK','NPR','NZD','OMR','PAB','PEN','PGK','PHP','PKR','PLN','PYG','QAR','RON','RSD','RUB','RWF','SAR','SBD','SCR','SDG','SEK','SGD','SHP','SLE','SOS','SRD','SSP','STN','SVC','SYP','SZL','THB','TJS','TMT','TND','TOP','TRY','TTD','TWD','TZS','UAH','UGX','USD','UYU','UZS','VES','VND','VUV','WST','XAF','XCD','XOF','XPF','YER','ZAR','ZMW','ZWG'] as const;
export const currencySchema = z.enum(currencies);
export const packagePriceSchema = z.string().regex(/^(?:0|[1-9]\d{0,8})(?:\.\d{1,6})?$/);
export const priceInputSchema = z.object({
  ...identitySchema.shape, packagePrice: packagePriceSchema,
  packageGrams: z.number().finite().min(.01).max(1_000_000_000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-5),
  currency: currencySchema
}).strict();
export type PriceInput = z.infer<typeof priceInputSchema>;
export const priceRecordSchema = priceInputSchema.extend({ provenance: provenanceSchema }).strict();
export type PriceRecord = z.infer<typeof priceRecordSchema>;
export const analysisRequestSchema = z.object({
  entries: entriesSchema, prices: z.array(priceInputSchema).max(LAB_LIMITS.maxIngredients).default([])
}).strict().refine(({ entries, prices }) => {
  const keys = new Set(entries.map(ingredientKey));
  return new Set(prices.map(ingredientKey)).size === prices.length && prices.every((price) => keys.has(ingredientKey(price)));
}, 'Prices must reference unique mixture identities');
export type AnalysisRequest = z.infer<typeof analysisRequestSchema>;

const number = z.number().finite().nonnegative();
const fraction = number.max(1);
const range = z.tuple([number.max(10), number.max(10)]);
export const coverageSchema = z.object({ known: fraction, verifiedLabel: fraction, experimental: fraction, heuristic: fraction, unknown: fraction }).strict();
export const dimensionResultSchema = z.object({
  score: number.max(10).nullable(), interval: range.nullable(),
  category: z.enum(['very-low','low','moderate','high','very-high']).nullable(),
  status: z.enum(['provisional','partially-supported','experimental','supported','insufficient']),
  coverage: coverageSchema, missing: z.array(z.string()),
  contributions: z.array(z.object({ key: z.string(), grams: number, score: number.max(10).nullable(), factor: number.min(1).max(4), provenance: provenanceSchema, uncertainty: range.nullable() }).strict())
}).strict();
export const costResultSchema = z.object({
  status: z.enum(['unavailable','partial','complete','mixed-currencies']), coverage: fraction,
  total: z.object({ amount: z.string(), currency: currencySchema }).strict().nullable(),
  subtotals: z.array(z.object({ amount: z.string(), currency: currencySchema }).strict()), missing: z.array(z.string()),
  items: z.array(z.object({ key: z.string(), grams: number, packageGrams: number, packagePrice: z.string(), currency: currencySchema,
    costPerGram: z.object({ numerator: z.string(), denominator: z.string() }).strict(), amount: z.string(), provenance: provenanceSchema }).strict())
}).strict();
export const experimentEvidenceSchema = z.object({
  experimentId: stableId, entries: entriesSchema, profileVersions: z.record(z.string(), z.string()),
  protocol: z.array(z.string().min(1)).min(1), methodology: z.string().min(1), evaluatorCount: z.number().int().nonnegative(),
  performedAt: z.iso.datetime(), sensory: z.record(dimensionSchema, sensoryValueSchema),
  media: z.array(z.string().min(1)), notes: z.string().nullable()
}).strict();
export type ExperimentEvidence = z.infer<typeof experimentEvidenceSchema>;
export const analysisResultSchema = z.object({
  modelVersion: z.literal(MODEL_VERSION), profileVersion: z.literal(PROFILE_VERSION), totalGrams: number,
  entries: z.array(mixtureEntrySchema), profiles: z.array(z.object({ key: z.string(), version: z.string().nullable() }).strict()),
  sensory: z.record(dimensionSchema, dimensionResultSchema),
  dominantNotes: z.array(dimensionSchema), distribution: z.array(z.object({ dimension: dimensionSchema, share: fraction }).strict()),
  heat: z.object({ category: z.enum(['mild','medium','hot','very-hot']).nullable(), chili: dimensionResultSchema,
    characters: z.array(z.enum(['chili','mustard','pepper','garlic','mixed','none'])), limited: z.boolean() }).strict(),
  color: z.object({ color: z.string().nullable(), coverage: fraction, unknown: z.array(z.string()), provenance: z.array(provenanceSchema), kind: z.literal('artistic') }).strict(),
  texture: z.object({ description: z.enum(['dry-blend','thick-looking','smooth-looking','light-looking','granular','unknown']), coverage: fraction, provenance: z.array(provenanceSchema), kind: z.literal('illustrative') }).strict(),
  cost: costResultSchema,
  allergens: z.object({ contains: z.array(z.string()), mayContain: z.array(z.string()), unknown: z.array(z.string()), coverage: fraction,
    declarations: z.array(z.object({ key: z.string(), declaration: allergenDeclarationSchema, provenance: provenanceSchema }).strict()),
    ingredientEvidence: z.array(z.object({ allergen: z.literal('mustard'), key: z.string(), status: z.enum(['label_transcribed', 'conflicting_label']), reference: z.string().min(1) }).strict()) }).strict(),
  evidence: z.array(z.object({ experimentId: stableId, exactComposition: z.literal(true), profileVersionsMatch: z.boolean() }).strict()),
  status: z.enum(['empty','provisional','partially-supported','experimental','supported','insufficient']),
  methodology: z.object({ id: z.literal('weighted-known-v1'), intensityThresholds: z.array(number), heatThresholds: z.array(number), potencyBounds: z.tuple([number, number]) }).strict(),
  limitations: z.array(z.enum(['uncalibrated','missing-sensory','artistic-color','illustrative-texture','missing-prices','mixed-currencies','allergens-incomplete','not-allergy-safety','no-chemistry','evidence-not-calibration']))
}).strict();
export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export type DimensionResult = z.infer<typeof dimensionResultSchema>;
export const analysisResponseSchema = z.object({ data: analysisResultSchema }).strict();
