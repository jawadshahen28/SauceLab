import { useMemo, useState, type ReactNode } from 'react';
import { analyzeMixture, analyzeNutrition, ingredientKey, type PriceInput, type NutritionMode } from '@saucelab/shared';
import { useMixture } from './mixtureContext';
import { LabAnalysisContext, nutritionScale, type LabAnalysisValue } from './analysisContext';

/** Shared visit-local state, scoped with the existing account draft. No AI/network effects. */
export function LabAnalysisProvider({ children }: { children: ReactNode }) {
  const context = useMixture(), entries = context.history.present.entries;
  const [costOptimization,setCostOptimization] = useState<LabAnalysisValue['costOptimization']>(null);
  const [prices, setPrices] = useState<PriceInput[]>([]);
  const [servingInput, setServingInput] = useState('30'), [batchInput, setBatchInput] = useState('1000');
  const [mode, setMode] = useState<NutritionMode>('label-only');
  const products = useMemo(() => context.ingredients.flatMap(ingredient => ingredient.product ? [ingredient.product] : []), [context.ingredients]);
  const data = useMemo(() => products.map(({ id, ingredientLabels, nutritionData }) => ({ id, ingredientLabels, nutritionData })), [products]);
  const activePrices = useMemo(() => prices.filter(price => entries.some(entry => ingredientKey(entry) === ingredientKey(price))), [entries, prices]);
  const flavor = useMemo(() => analyzeMixture({ entries, prices: activePrices }, { products: data }), [entries, activePrices, data]);
  const serving = nutritionScale(servingInput), batch = nutritionScale(batchInput);
  const nutrition = useMemo(() => analyzeNutrition({ entries, mode, servingGrams: serving.value, batchGrams: batch.value }, data), [entries, mode, serving.value, batch.value, data]);
  return <LabAnalysisContext.Provider value={{ costOptimization,setCostOptimization, prices, setPrices, products, flavor, nutrition, servingInput, setServingInput, batchInput, setBatchInput, mode, setMode }}>{children}</LabAnalysisContext.Provider>;
}
