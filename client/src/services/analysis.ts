import { analysisRequestSchema, analysisResponseSchema, type AnalysisRequest } from '@saucelab/shared';
import { apiRequest, ApiError } from './api';

// Optional server parity/integration entry point. The live Lab uses the same engine locally.
export const fetchMixtureAnalysis = (input: AnalysisRequest, signal: AbortSignal) => apiRequest('/analysis/mixture', (value) => {
  const parsed = analysisResponseSchema.safeParse(value);
  if (!parsed.success) throw new ApiError('INVALID_RESPONSE');
  return parsed.data;
}, { method: 'POST', body: JSON.stringify(analysisRequestSchema.parse(input)), signal, cache: 'no-store' });
