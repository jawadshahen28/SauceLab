import {
  productNutrientIds,
  productAnalysisDataSchema,
  productNutritionDataSchema,
  ingredientLabelDataSchema,
  type IngredientLabelData,
  type Product,
  type ProductAnalysisData,
  type ProductDataStatus,
  type ProductNutritionData
} from './contracts.js';

const labelReference = 'Prompt 009.4 user-supplied label transcription; not independently verified against a back-label photograph';
const estimateReference = 'Prompt 009.4 illustrative demo estimate; not manufacturer-verified';
const unavailableReference = 'Prompt 009.4: ingredient label unavailable';

function source(statuses: ProductDataStatus[], notes: string, reference: string | null = labelReference) {
  return { statuses, reference, verifiedAt: null, notes };
}

type NutritionValues = ProductNutritionData['values'];
type NutritionOriginal = NonNullable<ProductNutritionData['original']>;

function nutritionData(
  values: NutritionValues,
  options: { estimate?: boolean; original?: NutritionOriginal; energyReview?: boolean } = {}
): ProductNutritionData {
  const fieldSources = Object.fromEntries(productNutrientIds.map((nutrient) => {
    const value = values[nutrient];
    if (value === null) return [nutrient, source(['unknown'], 'No value was supplied for this nutrient.', null)];
    if (options.energyReview && nutrient === 'energyKcal') {
      return [nutrient, source(['label_transcribed', 'requires_review'], 'The supplied energy value is inconsistent with the listed macronutrients; excluded from nutrition totals pending confirmation.')];
    }
    if (options.estimate) return [nutrient, source(['illustrative_estimate'], 'Illustrative demo estimate only; not manufacturer-verified.', estimateReference)];
    if (options.original && options.original.basisGrams !== 100) {
      return [nutrient, source(['label_transcribed', 'label_normalized'], `Original label basis: ${options.original.basisGrams} g; normalized programmatically to 100 g.`)];
    }
    return [nutrient, source(['label_transcribed'], 'Transcribed from the user-supplied dataset; independent photograph confirmation is pending.')];
  })) as ProductNutritionData['fieldSources'];
  return productNutritionDataSchema.parse({
    basisGrams: 100,
    values,
    fieldSources,
    original: options.original ?? { basisGrams: 100, values }
  });
}

type ProductLabelData = Pick<Product, 'ingredients' | 'ingredientLabels' | 'nutritionData'>;

function ingredientList(items: string[], allergenEvidence: IngredientLabelData['allergenEvidence'] = []): ProductLabelData['ingredientLabels'] {
  const labelSource = source(['label_transcribed'], 'Transcribed from the user-supplied ingredient list; independent photograph confirmation is pending.');
  return ingredientLabelDataSchema.parse({
    status: 'label_transcribed',
    source: labelSource,
    labels: [{ language: 'en', items, source: labelSource }],
    allergenEvidence
  });
}

function unknownIngredients(): ProductLabelData['ingredientLabels'] {
  return ingredientLabelDataSchema.parse({
    status: 'unknown',
    source: source(['unknown'], 'Ingredient label not supplied.', unavailableReference),
    labels: [],
    allergenEvidence: []
  });
}

const mustardEvidence: IngredientLabelData['allergenEvidence'][number] = {
  allergen: 'mustard',
  status: 'label_transcribed',
  reference: 'Mustard is explicitly named in the supplied ingredient list; this is ingredient evidence, not a contains/may-contain declaration.'
};

const ambaLabels = ingredientLabelDataSchema.parse({
  status: 'conflicting_label',
  source: source(['conflicting_label', 'requires_review'], 'The supplied Arabic and English ingredient lists differ; preserve both and do not merge them.'),
  labels: [
    {
      language: 'ar',
      items: ['بهارات العمبة', 'حلبة', 'ملح ليمون', 'ملح كركم', 'مواد حافظة'],
      source: source(['conflicting_label'], 'Arabic label transcription supplied in Prompt 009.4; independent photograph confirmation is pending.')
    },
    {
      language: 'en',
      items: ['Vegetable oil', 'water', 'vinegar', 'sugar', 'salt', 'vegetable stabilizer (E412)', 'stearic acid', 'mustard', 'preservatives (E202, E211)', 'antioxidant (E305)'],
      source: source(['conflicting_label'], 'English label transcription supplied in Prompt 009.4; independent photograph confirmation is pending.')
    }
  ],
  allergenEvidence: [{
    allergen: 'mustard',
    status: 'conflicting_label',
    reference: 'Mustard appears in the supplied English ingredients but not in the conflicting Arabic list; treat this as a precautionary warning.'
  }]
});

const barbecueOriginal = { basisGrams: 35, values: { energyKcal: 45, proteinG: 0, carbohydratesG: 10, fatG: 0, sodiumMg: 260 } } as const;
const barbecueNormalized = Object.fromEntries(productNutrientIds.map((nutrient) => [
  nutrient,
  barbecueOriginal.values[nutrient] * 100 / barbecueOriginal.basisGrams
])) as NutritionValues;

export const productLabelDataById: Readonly<Record<string, ProductLabelData>> = {
  mexicano: {
    ingredients: ['Tomatoes', 'water', 'vinegar', 'pepper', 'sugar', 'onion', 'garlic', 'sodium carbonate', 'mixed spices', 'sodium benzoate'],
    ingredientLabels: ingredientList(['Tomatoes', 'water', 'vinegar', 'pepper', 'sugar', 'onion', 'garlic', 'sodium carbonate', 'mixed spices', 'sodium benzoate']),
    nutritionData: nutritionData({ energyKcal: 110, proteinG: 1.6, carbohydratesG: 26, fatG: 0, sodiumMg: 1083 })
  },
  barbecue: {
    ingredients: ['Water', 'tomato concentrate', 'salt', 'modified starch (E1422)', 'dry onion', 'garlic', 'spices', 'acidity regulator', 'food coloring (E150D)', 'stabilizers', 'preservatives (E200)'],
    ingredientLabels: ingredientList(['Water', 'tomato concentrate', 'salt', 'modified starch (E1422)', 'dry onion', 'garlic', 'spices', 'acidity regulator', 'food coloring (E150D)', 'stabilizers', 'preservatives (E200)']),
    nutritionData: nutritionData(barbecueNormalized, { original: barbecueOriginal })
  },
  'hot-chili': {
    ingredients: null,
    ingredientLabels: unknownIngredients(),
    nutritionData: nutritionData({ energyKcal: 65, proteinG: 1, carbohydratesG: 14, fatG: 0.5, sodiumMg: 900 }, { estimate: true })
  },
  'hot-ketchup': {
    ingredients: null,
    ingredientLabels: unknownIngredients(),
    nutritionData: nutritionData({ energyKcal: 115, proteinG: 1.5, carbohydratesG: 27, fatG: 0, sodiumMg: 800 }, { estimate: true })
  },
  ketchup: {
    ingredients: ['Tomato concentrate', 'water', 'sugar', 'salt', 'vinegar', 'spices', 'starch'],
    ingredientLabels: ingredientList(['Tomato concentrate', 'water', 'sugar', 'salt', 'vinegar', 'spices', 'starch']),
    nutritionData: nutritionData({ energyKcal: 115, proteinG: 1.5, carbohydratesG: 27.7, fatG: 0, sodiumMg: 740 })
  },
  amba: {
    ingredients: null,
    ingredientLabels: ambaLabels,
    nutritionData: nutritionData({ energyKcal: 240, proteinG: 0.31, carbohydratesG: 59.4, fatG: 0.27, sodiumMg: 20 })
  },
  mustard: {
    ingredients: ['Mustard', 'water', 'sugar', 'salt', 'vegetable stabilizer', 'preservatives'],
    ingredientLabels: ingredientList(['Mustard', 'water', 'sugar', 'salt', 'vegetable stabilizer', 'preservatives'], [mustardEvidence]),
    nutritionData: nutritionData({ energyKcal: 13, proteinG: 1.6, carbohydratesG: 13.1, fatG: 1.6, sodiumMg: 2654 }, { energyReview: true })
  },
  'thousand-island': {
    ingredients: ['Vegetable oils', 'water', 'vinegar', 'sugar', 'starch', 'salt', 'vegetable stabilizer (E412)', 'citric acid', 'mustard', 'spices', 'tomato paste', 'antioxidant (E385)'],
    ingredientLabels: ingredientList(['Vegetable oils', 'water', 'vinegar', 'sugar', 'starch', 'salt', 'vegetable stabilizer (E412)', 'citric acid', 'mustard', 'spices', 'tomato paste', 'antioxidant (E385)'], [mustardEvidence]),
    nutritionData: nutritionData({ energyKcal: 321, proteinG: 0.6, carbohydratesG: 13.4, fatG: 29.4, sodiumMg: 350 })
  },
  'sweet-chili': {
    ingredients: ['Sugar', 'water', 'starch', 'pepper', 'vinegar', 'acidity regulator', 'garlic', 'plant stabilizers', 'natural flavors', 'preservatives'],
    ingredientLabels: ingredientList(['Sugar', 'water', 'starch', 'pepper', 'vinegar', 'acidity regulator', 'garlic', 'plant stabilizers', 'natural flavors', 'preservatives']),
    nutritionData: nutritionData({ energyKcal: 62, proteinG: 1.1, carbohydratesG: 13, fatG: 0.9, sodiumMg: 570 })
  },
  mayonnaise: {
    ingredients: ['Vegetable oil', 'water', 'vinegar', 'sugar', 'starch', 'salt', 'vegetable stabilizer (E412)', 'citric acid', 'mustard', 'preservatives (E202, E211)', 'antioxidant (E385)'],
    ingredientLabels: ingredientList(['Vegetable oil', 'water', 'vinegar', 'sugar', 'starch', 'salt', 'vegetable stabilizer (E412)', 'citric acid', 'mustard', 'preservatives (E202, E211)', 'antioxidant (E385)'], [mustardEvidence]),
    nutritionData: nutritionData({ energyKcal: 608.8, proteinG: null, carbohydratesG: 4.56, fatG: 65.3, sodiumMg: 480 })
  }
};

const defaultProductAnalysisData = new Map<string, ProductAnalysisData>(Object.entries(productLabelDataById).map(([id, data]) => [
  id,
  productAnalysisDataSchema.parse({ id, ingredientLabels: data.ingredientLabels, nutritionData: data.nutritionData })
]));

export function productAnalysisDataMap(products?: readonly ProductAnalysisData[]): ReadonlyMap<string, ProductAnalysisData> {
  if (!products) return defaultProductAnalysisData;
  const result = new Map<string, ProductAnalysisData>();
  for (const product of products) {
    const parsed = productAnalysisDataSchema.parse(product);
    if (result.has(parsed.id)) throw new Error('Duplicate product analysis identity');
    result.set(parsed.id, parsed);
  }
  return result;
}

export function productLabelData(productId: string): ProductLabelData {
  const data = productLabelDataById[productId];
  if (!data) throw new Error(`Missing product label data for approved ID: ${productId}`);
  return data;
}
