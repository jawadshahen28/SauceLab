import { analyzeMixture, defaultProfileMap, ingredientKey, type AnalysisRequest } from '@saucelab/shared';
import { HttpError } from '../middleware/errors.js';

export function mixtureAnalysis(input: AnalysisRequest) {
  if (input.entries.some((entry) => !defaultProfileMap.has(ingredientKey(entry)))) throw new HttpError(400,'UNKNOWN_INGREDIENT','Unknown analysis ingredient');
  // Independent versioned registry, identical online/offline. No DB writes or provider calls.
  return analyzeMixture(input);
}
