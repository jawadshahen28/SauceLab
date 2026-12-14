import { createContext, useContext, type Dispatch, type SetStateAction } from 'react';
import { normalizeQuantityInput, type AnalysisResult, type NutritionResult, type NutritionMode, type PriceInput, type Product } from '@saucelab/shared';

// Existing Nutrition Analysis input validation, unchanged.
export function nutritionScale(value: string) {
  const normalized = normalizeQuantityInput(value);
  if (!normalized) return { value: null, valid: true };
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return { value: null, valid: false };
  const parsed = Number(normalized);
  const valid = Number.isFinite(parsed) && parsed >= .01 && parsed <= 1_000_000_000 && Math.abs(parsed * 100 - Math.round(parsed * 100)) < 1e-5;
  return { value: valid ? parsed : null, valid };
}
export interface LabAnalysisValue {
  costOptimization: { id: number; serving: string; currency: 'TRY' | 'ILS' | 'USD' } | null;
  setCostOptimization: Dispatch<SetStateAction<LabAnalysisValue['costOptimization']>>;
  prices: PriceInput[]; setPrices: Dispatch<SetStateAction<PriceInput[]>>; products: Product[];
  flavor: AnalysisResult; nutrition: NutritionResult;
  servingInput: string; setServingInput: Dispatch<SetStateAction<string>>;
  batchInput: string; setBatchInput: Dispatch<SetStateAction<string>>;
  mode: NutritionMode; setMode: Dispatch<SetStateAction<NutritionMode>>;
}
export const LabAnalysisContext = createContext<LabAnalysisValue | null>(null);
export function useLabAnalysis() { const value = useContext(LabAnalysisContext); if (!value) throw new Error('Missing LabAnalysisProvider'); return value; }
