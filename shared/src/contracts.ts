import { z } from 'zod';

export const languages = ['en', 'ar', 'tr'] as const;
export type Language = (typeof languages)[number];
export const productCategories = ['creamy', 'spicy', 'ketchup', 'barbecue', 'mustard', 'signature'] as const;
export const pairingIds = ['burgers', 'chicken', 'fries', 'grilledVegetables', 'sandwiches', 'salads', 'wraps', 'grilledMeats', 'rice', 'snacks'] as const;
export const stableId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
export const localizedText = z.object({ en: z.string().trim().min(1).max(4000), ar: z.string().trim().min(1).max(4000), tr: z.string().trim().min(1).max(4000) }).strict();
export const sourceSchema = z.object({
  type: z.enum(['owner-provided', 'packaging-photo', 'manufacturer', 'experiment', 'editorial']),
  reference: z.string().min(1).max(1000), verifiedAt: z.iso.datetime().nullable()
}).strict();

// Sensory intensity/acceptance ratings are not physical measurements or pH.
const score = z.number().finite().min(0).max(10).nullable();
export const sensorySchema = z.object({
  kind: z.enum(['estimate', 'human-rating']), scale: z.literal('0-10'),
  sweetness: score, saltiness: score, sourness: score, spiciness: score, creaminess: score,
  source: z.string().min(1).max(1000), recordedAt: z.iso.datetime()
}).strict();
export const phSchema = z.object({ value: z.number().finite().min(0).max(14), unit: z.literal('pH'), method: z.string().min(1), measuredAt: z.iso.datetime(), source: z.string().min(1) }).strict();
export const colorMeasurementSchema = z.object({
  space: z.literal('CIELAB'), l: z.number().min(0).max(100), a: z.number().min(-128).max(127), b: z.number().min(-128).max(127),
  illuminant: z.string().min(1), instrument: z.string().min(1), measuredAt: z.iso.datetime(), source: z.string().min(1)
}).strict();
export const textureSchema = z.object({ kind: z.enum(['observation', 'estimate']), description: z.string().min(1), source: z.string().min(1), recordedAt: z.iso.datetime() }).strict();
export const nutritionSchema = z.object({
  basisGrams: z.literal(100),
  nutrients: z.array(z.object({ name: z.string().min(1), value: z.number().finite().nonnegative(), unit: z.enum(['g', 'mg', 'kcal', 'kJ']) }).strict()),
  source: z.string().min(1), verifiedAt: z.iso.datetime().nullable()
}).strict();
export const productDataStatuses = ['label_transcribed', 'label_normalized', 'illustrative_estimate', 'conflicting_label', 'unknown', 'requires_review'] as const;
export const productDataStatusSchema = z.enum(productDataStatuses);
export const productFieldSourceSchema = z.object({
  statuses: z.array(productDataStatusSchema).min(1).max(productDataStatuses.length).refine((items) => new Set(items).size === items.length),
  reference: z.string().min(1).max(1000).nullable(),
  verifiedAt: z.iso.datetime().nullable(),
  notes: z.string().min(1).max(2000)
}).strict();
export const productNutrientIds = ['energyKcal', 'proteinG', 'carbohydratesG', 'fatG', 'sodiumMg'] as const;
export const productNutrientIdSchema = z.enum(productNutrientIds);
const productNutritionValuesSchema = z.object({
  energyKcal: z.number().finite().nonnegative().nullable(),
  proteinG: z.number().finite().nonnegative().nullable(),
  carbohydratesG: z.number().finite().nonnegative().nullable(),
  fatG: z.number().finite().nonnegative().nullable(),
  sodiumMg: z.number().finite().nonnegative().nullable()
}).strict();
const productNutrientSourcesSchema = z.object({
  energyKcal: productFieldSourceSchema,
  proteinG: productFieldSourceSchema,
  carbohydratesG: productFieldSourceSchema,
  fatG: productFieldSourceSchema,
  sodiumMg: productFieldSourceSchema
}).strict();
const productNutritionSnapshotSchema = z.object({
  basisGrams: z.number().finite().positive().max(100_000),
  values: productNutritionValuesSchema
}).strict();
export const productNutritionDataSchema = z.object({
  basisGrams: z.literal(100),
  values: productNutritionValuesSchema,
  fieldSources: productNutrientSourcesSchema,
  original: productNutritionSnapshotSchema.nullable()
}).strict().superRefine((nutrition, context) => {
  for (const nutrient of productNutrientIds) {
    const value = nutrition.values[nutrient];
    const statuses = nutrition.fieldSources[nutrient].statuses;
    if (value === null && !statuses.includes('unknown')) {
      context.addIssue({ code: 'custom', path: ['fieldSources', nutrient], message: 'Null nutrition values must be marked unknown' });
    }
    if (value !== null && statuses.includes('unknown')) {
      context.addIssue({ code: 'custom', path: ['fieldSources', nutrient], message: 'Known nutrition values cannot be marked unknown' });
    }
    if (statuses.includes('requires_review') && value === null) {
      context.addIssue({ code: 'custom', path: ['fieldSources', nutrient], message: 'Review values must be retained for review' });
    }
  }
});
export const ingredientLabelSchema = z.object({
  language: z.enum(['en', 'ar']),
  items: z.array(z.string().trim().min(1).max(500)).max(100),
  source: productFieldSourceSchema
}).strict();
export const ingredientAllergenEvidenceSchema = z.object({
  allergen: z.literal('mustard'),
  status: z.enum(['label_transcribed', 'conflicting_label']),
  reference: z.string().min(1).max(1000)
}).strict();
const unknownProductFieldSource: z.infer<typeof productFieldSourceSchema> = {
  statuses: ['unknown'],
  reference: null,
  verifiedAt: null,
  notes: 'Not supplied. Unknown is not zero or an absence declaration.'
};
export const ingredientLabelDataSchema = z.object({
  status: z.enum(['label_transcribed', 'conflicting_label', 'unknown', 'requires_review']),
  source: productFieldSourceSchema,
  labels: z.array(ingredientLabelSchema).max(2),
  allergenEvidence: z.array(ingredientAllergenEvidenceSchema).max(10)
}).strict().superRefine((data, context) => {
  if (data.status === 'unknown' && (data.labels.length || !data.source.statuses.includes('unknown'))) {
    context.addIssue({ code: 'custom', path: ['labels'], message: 'Unknown ingredient labels must not contain invented text' });
  }
  if (data.status === 'label_transcribed' && !data.labels.length) {
    context.addIssue({ code: 'custom', path: ['labels'], message: 'Transcribed ingredient data requires a label' });
  }
  if (data.status === 'conflicting_label' && (data.labels.length < 2 || !data.source.statuses.includes('conflicting_label'))) {
    context.addIssue({ code: 'custom', path: ['labels'], message: 'Conflicting ingredient data must preserve both labels' });
  }
});
export const unknownIngredientLabelData: {
  status: 'unknown';
  source: z.infer<typeof productFieldSourceSchema>;
  labels: z.infer<typeof ingredientLabelSchema>[];
  allergenEvidence: z.infer<typeof ingredientAllergenEvidenceSchema>[];
} = {
  status: 'unknown',
  source: unknownProductFieldSource,
  labels: [],
  allergenEvidence: []
};
export const priceSchema = z.object({ amount: z.number().finite().nonnegative(), currency: z.string().regex(/^[A-Z]{3}$/), basis: z.enum(['per-package', 'per-kg']), source: z.string().min(1), verifiedAt: z.iso.datetime().nullable() }).strict();
const assetPath = z.string().regex(/^\/assets\/[a-zA-Z0-9/_-]+\.(webp|png|jpg)$/);

export const productSchema = z.object({
  id: stableId, slug: stableId, brand: z.literal('Progress'), catalogOrder: z.number().int().nonnegative(), isActive: z.boolean(),
  names: localizedText, descriptions: localizedText, suggestedUses: localizedText,
  category: z.enum(productCategories), categories: z.array(z.enum(productCategories)).min(1), netWeightGrams: z.number().finite().positive(),
  images: z.object({ main: assetPath, card: assetPath, width: z.number().int().positive(), height: z.number().int().positive() }).strict(),
  pairings: z.array(z.enum(pairingIds)),
  verification: z.object({ identity: z.enum(['owner-provided', 'verified']), netWeight: z.enum(['owner-confirmed', 'packaging-verified', 'verified']), culinaryCopy: z.literal('editorial-suggestion'), manufacturerMetadata: z.enum(['not-provided', 'partial', 'verified']) }).strict(),
  dataSources: z.array(sourceSchema).min(1),
  ingredients: z.array(z.string().min(1)).nullable(), ingredientLabels: ingredientLabelDataSchema.default(unknownIngredientLabelData),
  nutrition: nutritionSchema.nullable(), nutritionData: productNutritionDataSchema.nullable().default(null), allergens: z.array(z.string().min(1)).nullable(),
  sensoryProfile: sensorySchema.nullable(), measuredPh: phSchema.nullable(), colorMeasurement: colorMeasurementSchema.nullable(),
  textureObservations: z.array(textureSchema).nullable(), price: priceSchema.nullable()
}).strict().refine((product) => product.categories.includes(product.category), { path: ['category'], message: 'Primary category must be included in categories' });
export const productAnalysisDataSchema = z.object({
  id: stableId,
  ingredientLabels: ingredientLabelDataSchema,
  nutritionData: productNutritionDataSchema.nullable()
}).strict();

export type Product = z.infer<typeof productSchema>;
export type ProductId = Product['id'];
export type ProductCategory = Product['category'];
export type ProductDataStatus = z.infer<typeof productDataStatusSchema>;
export type ProductNutritionData = z.infer<typeof productNutritionDataSchema>;
export type IngredientLabelData = z.infer<typeof ingredientLabelDataSchema>;
export type ProductAnalysisData = z.infer<typeof productAnalysisDataSchema>;
export type Pairing = (typeof pairingIds)[number];
export const productListResponseSchema = z.object({ data: z.array(productSchema), meta: z.object({ count: z.number().int().nonnegative(), total: z.number().int().nonnegative(), source: z.literal('mongodb') }).strict() }).strict()
  .refine((response) => response.meta.count === response.data.length && response.meta.total >= response.meta.count);
export const productResponseSchema = z.object({ data: productSchema, meta: z.object({ source: z.literal('mongodb') }).strict() }).strict();

export function localized(value: Product['names'], language?: string): string {
  return value[language === 'ar' || language === 'tr' ? language : 'en'];
}
export function normalizeSearch(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i').replace(/ـ/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').trim();
}
export function filterProducts(products: readonly Product[], query: string, category: ProductCategory | 'all') {
  const terms = normalizeSearch(query).split(/\s+/u).filter(Boolean);
  return products.filter((product) => (category === 'all' || product.categories.includes(category)) && terms.every((term) => normalizeSearch([product.brand, ...Object.values(product.names)].join(' ')).includes(term)));
}
