import { z } from 'zod';
import { gramsToUnits, ingredientKey, totalWeight, totalWeightUnits, type MixtureEntry } from '../mixture.js';
import { productNutrientIds, type ProductAnalysisData } from '../contracts.js';
import { productAnalysisDataMap } from '../productData.js';
import { entriesSchema } from './types.js';

export const nutritionModeSchema = z.enum(['label-only', 'include-demo-estimates']);
export type NutritionMode = z.infer<typeof nutritionModeSchema>;

const scaleGramsSchema = z.number().finite().min(.01).max(1_000_000_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-5, 'Use at most two decimal places');
export const nutritionRequestSchema = z.object({
  entries: entriesSchema,
  mode: nutritionModeSchema.default('label-only'),
  servingGrams: scaleGramsSchema.nullable().default(30),
  batchGrams: scaleGramsSchema.nullable().default(1000)
}).strict();

export const nutritionAmountSchema = z.object({
  recipe: z.number().finite().nonnegative().nullable(),
  per100g: z.number().finite().nonnegative().nullable(),
  serving: z.number().finite().nonnegative().nullable(),
  batch: z.number().finite().nonnegative().nullable()
}).strict();
export const nutritionCoverageSchema = z.object({
  label: z.number().finite().min(0).max(1),
  demoEstimate: z.number().finite().min(0).max(1),
  unknown: z.number().finite().min(0).max(1),
  requiresReview: z.number().finite().min(0).max(1)
}).strict();
export const nutritionNutrientResultSchema = z.object({
  nutrient: z.enum(['energyKcal', 'proteinG', 'carbohydratesG', 'fatG', 'sodiumMg']),
  unit: z.enum(['kcal', 'g', 'mg']),
  labelSubtotal: nutritionAmountSchema,
  demoEstimateSubtotal: nutritionAmountSchema,
  includedSubtotal: nutritionAmountSchema,
  completeLabelTotal: nutritionAmountSchema.nullable(),
  coverage: nutritionCoverageSchema,
  status: z.enum(['empty', 'complete-label-data', 'partial', 'includes-demo-estimates', 'requires-review']),
  missing: z.array(z.string()),
  excludedEstimates: z.array(z.string()),
  requiresReview: z.array(z.object({ key: z.string(), value: z.number().nonnegative() }).strict())
}).strict();
export const nutritionResultSchema = z.object({
  mode: nutritionModeSchema,
  totalGrams: z.number().finite().nonnegative(),
  servingGrams: scaleGramsSchema.nullable(),
  batchGrams: scaleGramsSchema.nullable(),
  nutrients: z.array(nutritionNutrientResultSchema).length(5)
}).strict();

export type NutritionAmount = z.infer<typeof nutritionAmountSchema>;
export type NutritionCoverage = z.infer<typeof nutritionCoverageSchema>;
export type NutritionNutrientResult = z.infer<typeof nutritionNutrientResultSchema>;
export type NutritionResult = z.infer<typeof nutritionResultSchema>;

const nutrientUnits = {
  energyKcal: 'kcal',
  proteinG: 'g',
  carbohydratesG: 'g',
  fatG: 'g',
  sodiumMg: 'mg'
} as const;
const labelStatuses = new Set(['label_transcribed', 'label_normalized']);
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function amounts(value: number | null, totalGrams: number, servingGrams: number | null, batchGrams: number | null): NutritionAmount {
  if (value === null) return { recipe: null, per100g: null, serving: null, batch: null };
  return {
    recipe: round(value),
    per100g: totalGrams ? round(value * 100 / totalGrams) : null,
    serving: totalGrams && servingGrams !== null ? round(value * servingGrams / totalGrams) : null,
    batch: totalGrams && batchGrams !== null ? round(value * batchGrams / totalGrams) : null
  };
}

function analyzeNutrient(
  entries: readonly MixtureEntry[],
  nutrient: keyof typeof nutrientUnits,
  mode: NutritionMode,
  totalGrams: number,
  totalUnits: number,
  servingGrams: number | null,
  batchGrams: number | null,
  products: ReadonlyMap<string, ProductAnalysisData>
): NutritionNutrientResult {
  let labelUnits = 0, estimateUnits = 0, unknownUnits = 0, reviewUnits = 0;
  let labelTotal = 0, estimateTotal = 0;
  const missing: string[] = [], excludedEstimates: string[] = [];
  const requiresReview: { key: string; value: number }[] = [];

  for (const entry of entries) {
    const key = ingredientKey(entry);
    const units = gramsToUnits(entry.grams);
    const data = entry.sourceType === 'progress-product' ? products.get(entry.ingredientId)?.nutritionData : null;
    const value = data?.values[nutrient] ?? null;
    const provenance = data?.fieldSources[nutrient];
    if (value === null || !provenance || provenance.statuses.includes('unknown')) {
      unknownUnits += units;
      missing.push(key);
      continue;
    }
    if (provenance.statuses.includes('requires_review') || provenance.statuses.includes('conflicting_label')) {
      reviewUnits += units;
      requiresReview.push({ key, value });
      continue;
    }
    if (provenance.statuses.includes('illustrative_estimate')) {
      estimateUnits += units;
      estimateTotal += entry.grams * value / 100;
      if (mode === 'label-only') excludedEstimates.push(key);
      continue;
    }
    if (provenance.statuses.some((status) => labelStatuses.has(status))) {
      labelUnits += units;
      labelTotal += entry.grams * value / 100;
      continue;
    }
    unknownUnits += units;
    missing.push(key);
  }

  const includedTotal = labelTotal + (mode === 'include-demo-estimates' ? estimateTotal : 0);
  const hasIncludedData = labelUnits > 0 || mode === 'include-demo-estimates' && estimateUnits > 0;
  const labelSubtotal = amounts(labelUnits ? labelTotal : null, totalGrams, servingGrams, batchGrams);
  const demoEstimateSubtotal = amounts(estimateUnits ? estimateTotal : null, totalGrams, servingGrams, batchGrams);
  const includedSubtotal = amounts(hasIncludedData ? includedTotal : null, totalGrams, servingGrams, batchGrams);
  const completeLabels = totalUnits > 0 && labelUnits === totalUnits && reviewUnits === 0;
  const status: NutritionNutrientResult['status'] = totalUnits === 0
    ? 'empty'
    : reviewUnits > 0
      ? 'requires-review'
      : unknownUnits > 0 || (mode === 'label-only' && estimateUnits > 0)
        ? 'partial'
        : mode === 'include-demo-estimates' && estimateUnits > 0
          ? 'includes-demo-estimates'
          : completeLabels
            ? 'complete-label-data'
            : 'partial';

  return {
    nutrient,
    unit: nutrientUnits[nutrient],
    labelSubtotal,
    demoEstimateSubtotal,
    includedSubtotal,
    completeLabelTotal: completeLabels ? labelSubtotal : null,
    coverage: {
      label: totalUnits ? labelUnits / totalUnits : 0,
      demoEstimate: totalUnits ? estimateUnits / totalUnits : 0,
      unknown: totalUnits ? unknownUnits / totalUnits : 0,
      requiresReview: totalUnits ? reviewUnits / totalUnits : 0
    },
    status,
    missing: [...new Set(missing)].sort(),
    excludedEstimates: [...new Set(excludedEstimates)].sort(),
    requiresReview
  };
}

/** Nutrient values are directly label-derived or explicitly tagged demo estimates; no nutrient is inferred from flavor scores. */
export function analyzeNutrition(input: unknown, productData?: readonly ProductAnalysisData[]): NutritionResult {
  const request = nutritionRequestSchema.parse(input);
  const entries = request.entries;
  const totalGrams = totalWeight(entries);
  const totalUnits = totalWeightUnits(entries);
  const products = productAnalysisDataMap(productData);
  return nutritionResultSchema.parse({
    mode: request.mode,
    totalGrams,
    servingGrams: request.servingGrams,
    batchGrams: request.batchGrams,
    nutrients: productNutrientIds.map((nutrient) =>
      analyzeNutrient(entries, nutrient, request.mode, totalGrams, totalUnits, request.servingGrams, request.batchGrams, products)
    )
  });
}
