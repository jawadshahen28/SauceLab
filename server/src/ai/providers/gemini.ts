import { z } from 'zod';
import { recipeProposalSchema, type AssistantReply, type AssistantRequest, type AssistantContext } from '@saucelab/shared';
import type { SauceLabAIProvider } from './types.js';
import { AIServiceError } from './unconfigured.js';
import { sauceLabSystemInstructions } from './geminiInstructions.js';

// Explicit, reviewed free-tier TEXT models; no moving aliases or automatic model fallback.
export const FREE_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'] as const;
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const responseEnvelope = z.object({
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  candidates: z.array(z.object({ finishReason: z.string(), content: z.object({ parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional(), thoughtSignature: z.string().max(8000).optional() }).strict()) }) })).max(1).optional()
});

function schemaFor(request: AssistantRequest, context: AssistantContext) {
  // Same proposal contract; cross-field refinements are enforced again after generation.
  const proposal = z.toJSONSchema(recipeProposalSchema, { unrepresentable: 'any' });
  const entry = (proposal.properties!.entries as { items: { properties: Record<string, unknown> } }).items;
  entry.properties.ingredientId = { type: 'string', enum: [...context.catalog.products.map(p => p.id), ...context.catalog.supporting.map(p => p.id)] };
  // Gemini supports a subset of JSON Schema. Zod's $schema annotation is unnecessary.
  delete proposal.$schema;
  delete proposal.properties!.baseEntries; // Server-owned base snapshot, never generated.
  if (request.development) {
    // A physical additive improvement and a new-batch reformulation are distinct
    // validated workflows. Do not let generation silently switch between them.
    proposal.properties!.operation = { type: 'string', enum: [request.development.operation] };
    proposal.required = [...new Set([...(proposal.required ?? []), 'operation'])];
  }
  // Generation accepts a narrower JSON Schema subset than local Zod. Keep the
  // same shape/enums; enforce every numeric/string bound with Zod after generation.
  const stripUnsupported = (value: unknown) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach(stripUnsupported); return; }
    const object = value as Record<string, unknown>;
    for (const name of ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'pattern', 'minLength', 'maxLength', 'minItems', 'maxItems']) delete object[name];
    Object.values(object).forEach(stripUnsupported);
  };
  stripUnsupported(proposal);
  return { type: 'object', additionalProperties: false, required: ['message', 'proposals'], properties: {
    message: { type: 'string' },
    production:{type:'object',additionalProperties:false,properties:{batchGrams:{type:'number'},servingGrams:{type:'number'},servings:{type:'integer'},dailyOrders:{type:'integer'},days:{type:'integer'}},required:['batchGrams','servingGrams','servings','dailyOrders','days']},
    proposals: { type: 'array', items: proposal }
  } };
}

export function geminiRequestBody(request: AssistantRequest, context: AssistantContext) {
  return {
    systemInstruction: { parts: [{ text: sauceLabSystemInstructions }] },
    contents: [
      ...request.history.map(turn => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.content }] })),
      { role: 'user', parts: [{ text: JSON.stringify({ culinaryContext: context, userMessage: request.message }) }] }
    ],
    generationConfig: { candidateCount: 1, maxOutputTokens: 4096, responseMimeType: 'application/json', responseJsonSchema: schemaFor(request, context) }
  };
}

async function readBounded(response: Response, signal: AbortSignal) {
  if (!response.body) throw new AIServiceError('AI_INVALID_RESPONSE');
  const reader = response.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try { while (true) { signal.throwIfAborted(); const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > 128000) throw new AIServiceError('AI_INVALID_RESPONSE'); chunks.push(value); } }
  finally { await reader.cancel().catch(() => undefined); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown; } catch { throw new AIServiceError('AI_INVALID_RESPONSE'); }
}

function statusError(status: number, body: unknown) {
  const parsed = z.object({ error: z.object({ details: z.array(z.object({ reason: z.string().optional() })).optional() }) }).safeParse(body);
  const invalidKey = parsed.success && parsed.data.error.details?.some(detail => detail.reason === 'API_KEY_INVALID' || detail.reason === 'API_KEY_EXPIRED');
  return new AIServiceError(invalidKey || status === 401 || status === 403 ? 'AI_INVALID_KEY' : status === 404 ? 'AI_MODEL_UNSUPPORTED' : status === 429 ? 'AI_QUOTA_EXCEEDED' : 'AI_UNAVAILABLE');
}

export function createGeminiProvider(options: { apiKey: string; model?: string; fetch?: typeof fetch; attemptTimeoutMs?: number; retryDelayMs?: number }): SauceLabAIProvider {
  const key = options.apiKey.trim(), model = options.model?.trim() || DEFAULT_GEMINI_MODEL;
  const eligible = (FREE_GEMINI_MODELS as readonly string[]).includes(model), transport = options.fetch ?? fetch;
  const assertReady = () => { if (!key) throw new AIServiceError('AI_NOT_CONFIGURED'); if (!eligible) throw new AIServiceError('AI_MODEL_UNSUPPORTED'); };
  return {
    id: model, configured: Boolean(key && eligible), assertReady,
    async respond({ request, context }, signal) {
      assertReady();
      const body = JSON.stringify(geminiRequestBody(request, context));
      if (Buffer.byteLength(body) > 160000) throw new AIServiceError('AI_CONTEXT_UNAVAILABLE');
      for (let attempt = 0; attempt < 2; attempt++) {
        // The free-tier endpoint has returned valid structured optimization
        // responses after 20+ seconds, and transient 503s after ~25 seconds.
        // Keep at most two attempts, but let either response reach the retry path.
        const deadline = AbortSignal.timeout(options.attemptTimeoutMs ?? 30000), combined = AbortSignal.any([signal, deadline]);
        try {
          // The key is only an HTTPS header, never a URL, log, response or browser variable.
          const response = await transport(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body, signal: combined
          });
          if (!response.ok) {
            // Structured diagnostics only: never log bodies, headers, URLs or keys.
            console.warn('Gemini request failed', JSON.stringify({ kind: 'http', status: response.status, attempt: attempt + 1 }));
            // Only explicit 500/503 responses receive one retry. No quota/key/model/network/timeout retries.
            if (attempt === 0 && [500, 503].includes(response.status) && Number(response.headers.get('retry-after') ?? 0) <= 1) {
              await response.body?.cancel();
              await new Promise<void>((resolve, reject) => { const timer = setTimeout(done, options.retryDelayMs ?? 1000); function done() { signal.removeEventListener('abort', abort); resolve(); } function abort() { clearTimeout(timer); reject(new AIServiceError('AI_TIMEOUT')); } signal.addEventListener('abort', abort, { once: true }); if (signal.aborted) abort(); });
              continue;
            }
            const details = await readBounded(response, combined).catch(() => null);
            throw statusError(response.status, details);
          }
          const envelope = responseEnvelope.safeParse(await readBounded(response, combined));
          if (!envelope.success || envelope.data.promptFeedback?.blockReason) throw new AIServiceError('AI_INVALID_RESPONSE');
          const candidate = envelope.data.candidates?.[0];
          if (!candidate || candidate.finishReason !== 'STOP') throw new AIServiceError('AI_INVALID_RESPONSE');
          const text = candidate.content.parts.filter(part => !part.thought).map(part => part.text ?? '').join('');
          if (!text || text.length > 24000) throw new AIServiceError('AI_INVALID_RESPONSE');
          try { return JSON.parse(text) as unknown; } catch { throw new AIServiceError('AI_INVALID_RESPONSE'); }
        } catch (error) {
          if (combined.aborted) throw new AIServiceError('AI_TIMEOUT');
          if (error instanceof AIServiceError) throw error;
          const cause = error instanceof Error && 'cause' in error ? error.cause : null;
          const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : null;
          console.warn('Gemini request failed', JSON.stringify({ kind: 'network', code: typeof code === 'string' && /^[A-Z_]{2,40}$/.test(code) ? code : 'UNKNOWN' }));
          // Never propagate fetch errors or Google's error text; either can contain sensitive details.
          throw new AIServiceError('AI_UNAVAILABLE');
        }
      }
      throw new AIServiceError('AI_UNAVAILABLE');
    }
  };
}

/** Conservative rejection of narrative attempts to bypass the structured analysis boundary. */
export function validateProviderNarrative(reply: AssistantReply) {
  const prose = [reply.message, ...reply.proposals.flatMap(p => [p.name, p.description, ...p.steps])].join('\n');
  const unsupported = /(?:\d[\d.,]*\s*(?:kcal|calories|kilocalories|kJ|سعرة|سعرات|كالوري|kalori|USD|EUR|TRY|ILS|دولار|ليرة)\b)|(?:(?:USD|EUR|TRY|ILS|\$|€|₺|₪)\s*\d)|(?:\d[\d.,]*\s*(?:g|mg|غ|غرام)\s*(?:of\s+)?(?:protein|fat|sodium|carbohydrate|بروتين|دهون|صوديوم|كربوهيدرات|protein|yağ|sodyum|karbonhidrat))|(?:allergen[- ]?free|free of (?:all )?allergens|no allergens|safe for (?:any|all|people with) allerg|100% safe|خالي(?:ة)? من (?:مسببات الحساسية|الحساسية)|آمن(?:ة)? (?:ل|لمن يعاني من )الحساسية|alerjensiz|alerjen içermez)/iu;
  if (unsupported.test(prose)) throw new AIServiceError('AI_INVALID_RESPONSE');
}
