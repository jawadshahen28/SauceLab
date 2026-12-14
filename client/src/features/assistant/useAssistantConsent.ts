import { useCallback, useSyncExternalStore } from 'react';

const prefix = 'saucelab.ai-consent.v1.';
const eventName = 'saucelab-ai-consent-change';
const memory = new Map<string, string>();
const volatileKeys = new Set<string>();
export function consentDisclosureVersion(disclosures: readonly string[]) { return JSON.stringify(['google-gemini', 1, ...disclosures]); }
function key(scope: string) { return prefix + scope; }
export function consentRecordMatches(record: string | null, version: string) {
  try { const parsed: unknown = JSON.parse(record ?? 'null'); return Boolean(parsed && typeof parsed === 'object' && 'accepted' in parsed && parsed.accepted === true && 'version' in parsed && parsed.version === version); } catch { return false; }
}
function read(scope: string | null, version: string) {
  if (!scope) return false;
  if (volatileKeys.has(key(scope))) return consentRecordMatches(memory.get(key(scope)) ?? null, version);
  try { return consentRecordMatches(localStorage.getItem(key(scope)), version); } catch { return consentRecordMatches(memory.get(key(scope)) ?? null, version); }
}
function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === null) memory.clear(); else if (event.key.startsWith(prefix)) { if (event.newValue === null) memory.delete(event.key); else memory.set(event.key, event.newValue); } callback(); };
  window.addEventListener('storage', onStorage); window.addEventListener(eventName, callback);
  return () => { window.removeEventListener('storage', onStorage); window.removeEventListener(eventName, callback); };
}
export function useAssistantConsent(scope: string | null, version: string) {
  const snapshot = useCallback(() => read(scope, version), [scope, version]);
  const accepted = useSyncExternalStore(subscribe, snapshot, () => false);
  function decide(accepted: boolean) {
    if (!scope) return;
    const record = JSON.stringify({ version, accepted }); memory.set(key(scope), record);
    try { localStorage.setItem(key(scope), record); volatileKeys.delete(key(scope)); } catch { volatileKeys.add(key(scope)); /* Session-only approval when storage is unavailable. */ }
    window.dispatchEvent(new Event(eventName));
  }
  return { accepted, grant: () => decide(true), withdraw: () => decide(false) };
}
