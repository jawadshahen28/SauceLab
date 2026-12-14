import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeNutrition, productLabelDataById, seedProducts, type MixtureEntry } from '@saucelab/shared';

const entry = (ingredientId: string, grams: number, sourceType: MixtureEntry['sourceType'] = 'progress-product'): MixtureEntry => ({ ingredientId, grams, sourceType });
const value = (result: ReturnType<typeof analyzeNutrition>, nutrient: string) => result.nutrients.find((item) => item.nutrient === nutrient)!;

test('50 g mayonnaise plus 50 g regular ketchup returns known subtotals and incomplete protein', () => {
  const result = analyzeNutrition({ entries: [entry('mayonnaise', 50), entry('ketchup', 50)] });
  assert.equal(result.totalGrams, 100);
  assert.equal(value(result, 'energyKcal').labelSubtotal.recipe, 361.9);
  assert.equal(value(result, 'carbohydratesG').labelSubtotal.recipe, 16.13);
  assert.equal(value(result, 'fatG').labelSubtotal.recipe, 32.65);
  assert.equal(value(result, 'sodiumMg').labelSubtotal.recipe, 610);
  assert.equal(value(result, 'proteinG').labelSubtotal.recipe, .75);
  assert.equal(value(result, 'proteinG').coverage.label, .5);
  assert.equal(value(result, 'proteinG').coverage.unknown, .5);
  assert.equal(value(result, 'proteinG').completeLabelTotal, null);
});

test('barbecue retains original per-35 g values and normalizes its recipe values to per 100 g', () => {
  const barbecue = productLabelDataById.barbecue!.nutritionData!;
  assert.equal(barbecue.basisGrams, 100);
  assert.deepEqual(barbecue.original, {
    basisGrams: 35,
    values: { energyKcal: 45, proteinG: 0, carbohydratesG: 10, fatG: 0, sodiumMg: 260 }
  });
  assert.equal(barbecue.values.energyKcal, 45 * 100 / 35);
  const serving = analyzeNutrition({ entries: [entry('barbecue', 35)] });
  assert.equal(value(serving, 'energyKcal').labelSubtotal.recipe, 45);
  assert.equal(value(serving, 'sodiumMg').labelSubtotal.recipe, 260);
});

test('review-required mustard energy is retained as evidence but excluded from totals', () => {
  const result = analyzeNutrition({ entries: [entry('mustard', 100)] });
  const energy = value(result, 'energyKcal');
  assert.equal(energy.labelSubtotal.recipe, null);
  assert.equal(energy.coverage.requiresReview, 1);
  assert.equal(energy.requiresReview[0]!.value, 13);
  assert.equal(energy.status, 'requires-review');
  assert.equal(value(result, 'proteinG').labelSubtotal.recipe, 1.6);
});

test('demo estimates are excluded by default and included only in explicit demo mode', () => {
  const entries = [entry('hot-chili', 100)];
  const labelOnly = analyzeNutrition({ entries });
  assert.equal(value(labelOnly, 'energyKcal').labelSubtotal.recipe, null);
  assert.equal(value(labelOnly, 'energyKcal').demoEstimateSubtotal.recipe, 65);
  assert.equal(value(labelOnly, 'energyKcal').includedSubtotal.recipe, null);
  assert.equal(value(labelOnly, 'energyKcal').coverage.demoEstimate, 1);
  const demo = analyzeNutrition({ entries, mode: 'include-demo-estimates' });
  assert.equal(value(demo, 'energyKcal').includedSubtotal.recipe, 65);
  assert.equal(value(demo, 'energyKcal').status, 'includes-demo-estimates');
});

test('serving and batch totals scale from the current mixture; missing inputs remain unknown', () => {
  const result = analyzeNutrition({
    entries: [entry('mayonnaise', 50), entry('ketchup', 50)],
    servingGrams: 30,
    batchGrams: 500
  });
  assert.equal(value(result, 'energyKcal').labelSubtotal.per100g, 361.9);
  assert.equal(value(result, 'energyKcal').labelSubtotal.serving, 108.57);
  assert.equal(value(result, 'energyKcal').labelSubtotal.batch, 1809.5);
  assert.equal(value(result, 'proteinG').labelSubtotal.per100g, .75);
  assert.equal(value(result, 'proteinG').labelSubtotal.serving, .23);
});

test('empty mixtures and unsupported ingredient nutrition never fabricate zero values', () => {
  const empty = analyzeNutrition({ entries: [] });
  assert.equal(empty.totalGrams, 0);
  assert.ok(empty.nutrients.every((nutrient) => nutrient.status === 'empty' && nutrient.labelSubtotal.recipe === null));
  const unknown = analyzeNutrition({ entries: [entry('proposed-paprika', 20, 'supporting-ingredient')] });
  assert.ok(unknown.nutrients.every((nutrient) => nutrient.status === 'partial' && nutrient.labelSubtotal.recipe === null && nutrient.coverage.unknown === 1));
});

test('provided Product API data is authoritative instead of silently falling back to bundled values', () => {
  const productData = seedProducts.map(({ id, ingredientLabels }) => ({ id, ingredientLabels, nutritionData: null }));
  const result = analyzeNutrition({ entries: [entry('ketchup', 100)] }, productData);
  assert.equal(value(result, 'energyKcal').labelSubtotal.recipe, null);
  assert.equal(value(result, 'energyKcal').coverage.unknown, 1);
});

test('only the ten approved product identities receive supplied label data', () => {
  assert.deepEqual(seedProducts.map((product) => product.id), Object.keys(productLabelDataById).sort((a, b) => {
    const order = new Map(seedProducts.map((product, index) => [product.id, index]));
    return order.get(a)! - order.get(b)!;
  }));
  assert.equal(productLabelDataById['hot-chili']!.ingredientLabels.status, 'unknown');
  assert.equal(productLabelDataById['hot-ketchup']!.ingredientLabels.status, 'unknown');
  const amba = productLabelDataById.amba!.ingredientLabels;
  assert.equal(amba.status, 'conflicting_label');
  assert.deepEqual(amba.labels.map((label) => label.language), ['ar', 'en']);
  assert.equal(amba.allergenEvidence[0]!.status, 'conflicting_label');
  assert.equal(productLabelDataById.mayonnaise!.nutritionData!.values.proteinG, null);
});
