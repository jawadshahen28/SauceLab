import { assistantRequestSchema, validateAssistantReply, ingredientKey, type AssistantContext, type AssistantRequest } from '@saucelab/shared';
import type { SauceLabAIProvider } from '../providers/types.js';
import { AIServiceError, unconfiguredProvider } from '../providers/unconfigured.js';
import { createGeminiProvider, validateProviderNarrative } from '../providers/gemini.js';
import { trustedAssistantContext } from './context.js';
import { env } from '../../config/env.js';
import { evaluateCandidate, resultingRecipe, restaurantCalculation } from '@saucelab/shared';

/** The future context factory must load an authoritative catalog and server-checked account mode. */
export type TrustedAssistantContextFactory = (request: AssistantRequest, signal: AbortSignal, accountMode?: AssistantRequest['accountMode']) => Promise<AssistantContext>;
export function createAssistantService(provider: SauceLabAIProvider = unconfiguredProvider, contextFactory?: TrustedAssistantContextFactory) {
  return {
    status: () => ({ configured: provider.configured && Boolean(contextFactory), provider: provider.configured && contextFactory ? provider.id : null }),
    async chat(input: unknown, signal: AbortSignal, accountMode: AssistantRequest['accountMode'] = 'guest') {
      const request = assistantRequestSchema.parse(input);
      provider.assertReady?.();
      if (!provider.configured || !contextFactory) throw new AIServiceError('AI_NOT_CONFIGURED');
      if (!request.externalProcessingConsent) throw new AIServiceError('AI_CONSENT_REQUIRED');
      try {
        const context = await contextFactory(request, signal, accountMode);
        const raw = await provider.respond({ request: { ...request, accountMode: context.accountMode }, context }, signal);
        const available = new Set([...context.catalog.products.map(product => `progress-product:${product.id}`), ...context.catalog.supporting.map(item => `supporting-ingredient:${item.id}`)]);
        // Provider-supplied analysis fields are rejected. All metrics are calculated by the app.
        const reply = validateAssistantReply(raw, available);
        if(reply.production)restaurantCalculation(request.entries,request.prices,reply.production);
        for(const proposal of reply.proposals){
          const operation=proposal.operation??'new-batch';
          if(request.development&&operation!==request.development.operation){console.warn('Optimization response rejected', JSON.stringify({stage:'operation',expected:request.development.operation,received:operation}));throw new AIServiceError('AI_INVALID_RESPONSE');}
          if(operation==='additive'){if(!request.entries.length)throw new AIServiceError('AI_INVALID_RESPONSE');proposal.baseEntries=request.entries;}
          const entries=operation==='additive'?resultingRecipe(request.entries,proposal.entries):proposal.entries;
          const evaluation=evaluateCandidate(request.entries,entries,request.prices,context.catalog.products,request.development);
          if(evaluation.issues.length){console.warn('Optimization response rejected', JSON.stringify({stage:'constraints',issues:evaluation.issues}));throw new AIServiceError('AI_INVALID_RESPONSE');}
        }
        validateProviderNarrative(reply);
        for (const proposal of reply.proposals) if (new Set(proposal.entries.map(ingredientKey)).size !== proposal.entries.length) throw new AIServiceError('AI_INVALID_RESPONSE');
        return reply;
      } catch (error) {
        if (error instanceof AIServiceError) throw error;
        console.warn('Assistant response rejected', JSON.stringify({stage:'validation'}));
        throw new AIServiceError(signal.aborted ? 'AI_TIMEOUT' : 'AI_INVALID_RESPONSE');
      }
    }
  };
}
export const assistantService = createAssistantService(createGeminiProvider({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }), trustedAssistantContext);
