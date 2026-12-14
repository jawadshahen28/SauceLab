import type { AssistantContext, AssistantRequest } from '@saucelab/shared';

/** Gemini will implement this server-only boundary. Its output is always untrusted. */
export interface SauceLabAIProvider {
  readonly id: string;
  readonly configured: boolean;
  assertReady?(): void;
  respond(input: { request: AssistantRequest; context: AssistantContext }, signal: AbortSignal): Promise<unknown>;
}
