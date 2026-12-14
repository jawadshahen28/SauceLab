import type { SauceLabAIProvider } from './types.js';

export type AIErrorCode = 'AI_NOT_CONFIGURED' | 'AI_UNAVAILABLE' | 'AI_INVALID_RESPONSE' | 'AI_INVALID_KEY' | 'AI_MODEL_UNSUPPORTED' | 'AI_QUOTA_EXCEEDED' | 'AI_TIMEOUT' | 'AI_CONTEXT_UNAVAILABLE' | 'AI_CONSENT_REQUIRED' | 'AI_REQUEST_IN_PROGRESS' | 'AI_BUSY';
export class AIServiceError extends Error {
  constructor(public readonly code: AIErrorCode) { super(code); }
}
export const unconfiguredProvider: SauceLabAIProvider = {
  id: 'unconfigured', configured: false,
  async respond() { throw new AIServiceError('AI_NOT_CONFIGURED'); }
};
