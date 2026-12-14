import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AssistantValidationError, type AssistantContext, type AssistantReply, type AssistantRequest } from '@saucelab/shared';
import { ApiError } from '../../services/api';
import { assistantTransport } from '../../services/assistant';

export interface ChatMessage { id: string; role: 'user' | 'assistant'; content: string; proposals?: AssistantReply['proposals']; totalGrams?: number; production?:NonNullable<AssistantReply['production']>|undefined; productionEntries?:AssistantRequest['entries']; optimized?: boolean; goal?: string | undefined }
export type ChatError = 'notConfigured' | 'unavailable' | 'invalidResponse' | 'invalidContext' | 'rateLimited' | 'invalidKey' | 'unsupportedModel' | 'quota' | 'timeout' | 'contextUnavailable' | 'consentRequired' | 'duplicate' | 'serviceBusy';
type Attempt = { request: AssistantRequest; context: AssistantContext };
type ScopedAttempt = Attempt & { scope: string | null };
export function useAssistantChat(open: boolean, prepare: (message: string, history: AssistantRequest['history']) => Attempt, permission: { allowed: boolean; scope: string | null }) {
  const [conversation, setConversation] = useState<{ scope: string | null; messages: ChatMessage[] }>({ scope: permission.scope, messages: [] }), [loading, setLoading] = useState(false);
  const messages = conversation.scope === permission.scope ? conversation.messages : [];
  const permissionRef = useRef(permission);
  useLayoutEffect(() => { permissionRef.current = permission; });
  const [error, setError] = useState<ChatError | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [availability, setAvailability] = useState<'checking' | 'ready' | 'unconfigured' | 'unavailable'>('checking');
  const flight = useRef<AbortController | null>(null), generation = useRef(0), lastAttempt = useRef<ScopedAttempt | null>(null);
  const [previousPermission,setPreviousPermission]=useState(permission);
  if(previousPermission.allowed!==permission.allowed||previousPermission.scope!==permission.scope){
    setPreviousPermission(permission);setConversation({scope:permission.scope,messages:[]});setLoading(false);setError(null);setRetryable(false);
  }
  useEffect(()=>{generation.current++;flight.current?.abort();flight.current=null;lastAttempt.current=null;},[permission.scope,permission.allowed]);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function check(attempt = 0) {
      try {
        const status = await assistantTransport.status(controller.signal);
        if (!controller.signal.aborted) setAvailability(status.configured ? 'ready' : 'unconfigured');
      } catch (failure) {
        if (controller.signal.aborted) return;
        setAvailability('unavailable');
        const transient = failure instanceof ApiError && (failure.code === 'NETWORK_ERROR' || [500,502,503,504].includes(failure.status ?? 0));
        // Recheck only the read-only status endpoint after startup/proxy failures.
        // Never replay a culinary message or retry authorization/quota rejections.
        if (transient && attempt < 3) timer = setTimeout(() => void check(attempt + 1), 1000 * 2 ** attempt);
      }
    }
    void check();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [open]);
  useEffect(() => () => { generation.current++; flight.current?.abort(); }, []);

  async function run(attempt: ScopedAttempt) {
    if (!permissionRef.current.allowed || attempt.scope !== permissionRef.current.scope) return;
    const controller = new AbortController(), version = generation.current;
    flight.current = controller; lastAttempt.current = attempt; setRetryable(true); setLoading(true); setError(null);
    try {
      const reply = await assistantTransport.send(attempt.request, attempt.context, controller.signal);
      if (controller.signal.aborted || version !== generation.current || !permissionRef.current.allowed || attempt.scope !== permissionRef.current.scope) return;
      setConversation(previous => ({ scope: attempt.scope, messages: [...(previous.scope === attempt.scope ? previous.messages : []).slice(-39), { id: crypto.randomUUID(), role: 'assistant', content: reply.message, proposals: reply.proposals,production:reply.production,productionEntries:attempt.request.entries, optimized: Boolean(attempt.request.development), goal: attempt.request.development?.goal }] }));
      lastAttempt.current = null; setRetryable(false); setAvailability('ready');
    } catch (failure) {
      if (controller.signal.aborted || version !== generation.current) return;
      const code = failure instanceof ApiError ? failure.serverCode : null;
      const knownErrors: Record<string, ChatError> = { AI_NOT_CONFIGURED: 'notConfigured', RATE_LIMITED: 'rateLimited', AI_INVALID_REQUEST: 'invalidContext', AI_INVALID_RESPONSE: 'invalidResponse', AI_INVALID_KEY: 'invalidKey', AI_MODEL_UNSUPPORTED: 'unsupportedModel', AI_QUOTA_EXCEEDED: 'quota', AI_TIMEOUT: 'timeout', AI_CONTEXT_UNAVAILABLE: 'contextUnavailable', AI_CONSENT_REQUIRED: 'consentRequired', AI_REQUEST_IN_PROGRESS: 'duplicate', AI_BUSY: 'serviceBusy' };
      const next: ChatError = code && knownErrors[code] || (failure instanceof AssistantValidationError || failure instanceof ApiError && failure.code === 'INVALID_RESPONSE' ? 'invalidResponse' : 'unavailable');
      setError(next); if (next === 'notConfigured') setAvailability('unconfigured');
    } finally {
      if (version === generation.current) { flight.current = null; setLoading(false); }
    }
  }
  function send(text: string) {
    if (!permission.allowed || !permission.scope) { setError('consentRequired'); return false; }
    if (flight.current || !text.trim()) return false;
    const history = messages.map(({ role, content }) => ({ role, content })).slice(-16);
    while (history.reduce((sum, turn) => sum + turn.content.length, 0) > 16000) history.shift();
    let attempt: ScopedAttempt;
    try { attempt = { ...prepare(text.trim(), history), scope: permission.scope }; }
    catch { lastAttempt.current = null; setRetryable(false); setError('invalidContext'); return false; }
    setConversation(previous => ({ scope: attempt.scope, messages: [...(previous.scope === attempt.scope ? previous.messages : []).slice(-39), { id: crypto.randomUUID(), role: 'user', content: text.trim(), totalGrams: attempt.context.mixture.totalGrams }] }));
    void run(attempt); return true;
  }
  const newChat = useCallback(() => { generation.current++; flight.current?.abort(); flight.current = null; lastAttempt.current = null; setRetryable(false); setConversation({ scope: permissionRef.current.scope, messages: [] }); setError(null); setLoading(false); }, []);
  return { messages, loading, error, availability, send, newChat, retry: () => { if (!flight.current && lastAttempt.current) void run(lastAttempt.current); }, canRetry: retryable };
}
