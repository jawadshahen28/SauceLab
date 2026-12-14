import { createHash } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { assistantRequestSchema, type AssistantRequest } from '@saucelab/shared';
import { assistantService, type createAssistantService } from '../ai/engine/assistant.js';
import { assistantAccountMode } from '../ai/engine/context.js';
import { AIServiceError } from '../ai/providers/unconfigured.js';
import { HttpError } from '../middleware/errors.js';

export function createAssistantHandlers(service: ReturnType<typeof createAssistantService>, resolveMode: (req: Request) => Promise<AssistantRequest['accountMode']> = assistantAccountMode) {
  const active = new Set<string>();
  let budgetDay = '', dailyRequests = 0;
  const getStatus: RequestHandler = (_req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json({ data: service.status() }); };
  const chat: RequestHandler = async (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = assistantRequestSchema.safeParse(req.body);
    if (!parsed.success) return next(new HttpError(400, 'AI_INVALID_REQUEST', 'Invalid assistant request'));
    const fingerprint = createHash('sha256').update(req.ip ?? '').update(JSON.stringify(parsed.data)).digest('hex');
    const day = new Date().toISOString().slice(0, 10);
    if (budgetDay !== day) { budgetDay = day; dailyRequests = 0; }
    if (active.has(fingerprint)) return next(new HttpError(409, 'AI_REQUEST_IN_PROGRESS', 'Assistant request already in progress'));
    if (active.size >= 2) return next(new HttpError(503, 'AI_BUSY', 'Assistant is busy'));
    if (service.status().configured && dailyRequests >= 50) return next(new HttpError(429, 'AI_QUOTA_EXCEEDED', 'Assistant daily limit reached'));
    active.add(fingerprint);
    const cancellation = new AbortController(), deadline = AbortSignal.timeout(35_000), signal = AbortSignal.any([cancellation.signal, deadline]);
    const disconnect = () => { if (!res.writableEnded) cancellation.abort(); }; res.once('close', disconnect);
    try {
      const ready = service.status().configured;
      if (ready && !parsed.data.externalProcessingConsent) throw new AIServiceError('AI_CONSENT_REQUIRED');
      if (ready) dailyRequests++;
      const mode = ready ? await resolveMode(req) : 'guest';
      const reply = await service.chat(parsed.data, signal, mode);
      if (!signal.aborted) res.json({ data: reply });
      else if (!res.destroyed) next(new HttpError(504, 'AI_TIMEOUT', 'Assistant request timed out'));
    } catch (error) {
      const code = error instanceof AIServiceError ? error.code : 'AI_UNAVAILABLE';
      const status = code === 'AI_CONSENT_REQUIRED' ? 403 : code === 'AI_QUOTA_EXCEEDED' ? 429 : code === 'AI_TIMEOUT' ? 504 : 503;
      if (status === 429) res.setHeader('Retry-After', '60');
      if (!res.destroyed) next(new HttpError(status, code, 'Assistant service unavailable'));
    } finally { active.delete(fingerprint); res.removeListener('close', disconnect); }
  };
  return { getStatus, chat };
}
const handlers = createAssistantHandlers(assistantService);
export const getAssistantStatus = handlers.getStatus;
export const postAssistantChat = handlers.chat;
