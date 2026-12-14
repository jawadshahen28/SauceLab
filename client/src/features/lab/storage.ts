import { createDraft, restoreMixture, serializeMixture, type MixtureHistory } from '@saucelab/shared';
export const LAB_STORAGE_PREFIX = 'saucelab.lab.v1.';
export const draftStorageKey = (scope: string) => LAB_STORAGE_PREFIX + scope;
export type DraftNotice = 'invalid' | 'futureVersion' | 'storageUnavailable' | 'catalogChanged' | 'guestImported' | 'mixingReset' | null;
export function loadDraft(scope: string): { history: MixtureHistory; notice: DraftNotice; loaded: boolean } {
  const empty = { past: [], present: createDraft(), future: [] };
  try { const value = localStorage.getItem(draftStorageKey(scope)); if (!value) return { history: empty, notice: null, loaded: false }; const restored = restoreMixture(value); return restored.status === 'restored' ? { history: restored.history, notice: restored.mixingReset ? 'mixingReset' : null, loaded: true } : { history: empty, notice: restored.status, loaded: false }; } catch { return { history: empty, notice:'storageUnavailable', loaded:false }; }
}
export function persistDraft(scope: string, history: MixtureHistory) { try { localStorage.setItem(draftStorageKey(scope),serializeMixture(history)); return true; } catch { return false; } }
export function removeDraft(scope: string) { try { localStorage.removeItem(draftStorageKey(scope)); } catch { /* In-memory isolation still applies. */ } }
export function clearOtherAccountDrafts(activeScope: string) { try { const keys=Array.from({length:localStorage.length},(_,index)=>localStorage.key(index)); for(const key of keys) if(key?.startsWith(LAB_STORAGE_PREFIX+'account:') && key!==draftStorageKey(activeScope))localStorage.removeItem(key); } catch { /* No inaccessible storage is read into another account. */ } }
