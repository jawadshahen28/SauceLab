import { assistantRequestSchema, assistantResponseSchema, assistantStatusSchema, validateAssistantReply, type AssistantContext, type AssistantRequest } from '@saucelab/shared';
import { apiRequest, ApiError } from './api';

export const assistantTransport = {
  status: (signal: AbortSignal) => apiRequest('/ai/status', value => {
    const parsed = assistantStatusSchema.safeParse(value); if (!parsed.success) throw new ApiError('INVALID_RESPONSE'); return parsed.data.data;
  }, { signal, cache: 'no-store' }),
  async send(input: AssistantRequest, context: AssistantContext, signal: AbortSignal) {
    const result = await apiRequest('/ai/chat', value => {
      const parsed = assistantResponseSchema.safeParse(value); if (!parsed.success) throw new ApiError('INVALID_RESPONSE', undefined, 'AI_INVALID_RESPONSE'); return parsed.data.data;
    }, { method: 'POST', body: JSON.stringify(assistantRequestSchema.parse(input)), signal, cache: 'no-store' }, 40_000);
    const available = new Set([...context.catalog.products.map(item => `progress-product:${item.id}`), ...context.catalog.supporting.map(item => `supporting-ingredient:${item.id}`)]);
    return validateAssistantReply(result, available);
  }
};
