import { z } from 'zod';

export const LAB_LIMITS = { minGrams: 0.01, maxIngredientGrams: 5000, maxTotalGrams: 10000, maxIngredients: 40, history: 30, storageCharacters: 256000 } as const;
export const sourceTypeSchema = z.enum(['progress-product', 'supporting-ingredient']);
export type IngredientSourceType = z.infer<typeof sourceTypeSchema>;
export type MixtureErrorCode = 'invalidQuantity' | 'quantityPrecision' | 'ingredientLimit' | 'totalLimit' | 'ingredientCount' | 'missingIngredient';
export class MixtureError extends Error { constructor(public readonly code: MixtureErrorCode) { super(code); } }
export function normalizeQuantityInput(value: string) {
  return value.trim().replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) - (digit >= '۰' ? 1776 : 1632))).replace(/[٫,]/g, '.');
}
export function gramsToUnits(value: unknown): number {
  if (typeof value === 'string') {
    const normalized = normalizeQuantityInput(value);
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) throw new MixtureError('invalidQuantity');
    value = Number(normalized);
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < LAB_LIMITS.minGrams) throw new MixtureError('invalidQuantity');
  const units = Math.round(value * 100);
  if (!Number.isSafeInteger(units) || value > LAB_LIMITS.maxIngredientGrams) throw new MixtureError('ingredientLimit');
  if (Math.abs(value - units / 100) > 1e-8) throw new MixtureError('quantityPrecision');
  return units;
}
const quantitySchema = z.number().finite().positive().refine((value) => { try { gramsToUnits(value); return true; } catch { return false; } });
export const mixtureEntrySchema = z.object({ ingredientId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/), sourceType: sourceTypeSchema, grams: quantitySchema }).strict();
export type MixtureEntry = z.infer<typeof mixtureEntrySchema>;
export const ingredientKey = (entry: Pick<MixtureEntry, 'ingredientId' | 'sourceType'>) => `${entry.sourceType}:${entry.ingredientId}`;
export const blendSchema = z.object({ version: z.literal(1), entries: z.array(mixtureEntrySchema).min(2).max(LAB_LIMITS.maxIngredients) }).strict()
  .refine((blend) => new Set(blend.entries.map(ingredientKey)).size === blend.entries.length);
export type BlendMetadata = z.infer<typeof blendSchema>;
export function validBlendBase(entries: readonly MixtureEntry[], base: readonly MixtureEntry[]) {
  const amounts = new Map(entries.map((entry) => [ingredientKey(entry), Math.round(entry.grams * 100)]));
  return base.every((entry) => (amounts.get(ingredientKey(entry)) ?? 0) >= Math.round(entry.grams * 100));
}
// Canonical integer amounts, independent of entry order or timestamps. Not a security hash.
export const compositionFingerprint = (entries: readonly MixtureEntry[]) => entries.map((entry) => `${ingredientKey(entry)}=${gramsToUnits(entry.grams)}`).sort().join('|');
export const mixtureDraftSchema = z.object({ schemaVersion: z.literal(1), id: z.uuid(), entries: z.array(mixtureEntrySchema).max(LAB_LIMITS.maxIngredients), blend: blendSchema.optional(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime() }).strict()
  .refine((draft) => new Set(draft.entries.map(ingredientKey)).size === draft.entries.length)
  .refine((draft) => draft.entries.reduce((sum, item) => sum + Math.round(item.grams * 100), 0) <= LAB_LIMITS.maxTotalGrams * 100)
  .refine((draft) => Date.parse(draft.updatedAt) >= Date.parse(draft.createdAt))
  .refine((draft) => !draft.blend || validBlendBase(draft.entries, draft.blend.entries));
export type MixtureDraft = z.infer<typeof mixtureDraftSchema>;
export const mixtureHistorySchema = z.object({ past: z.array(mixtureDraftSchema).max(LAB_LIMITS.history), present: mixtureDraftSchema, future: z.array(mixtureDraftSchema).max(LAB_LIMITS.history) }).strict();
export type MixtureHistory = z.infer<typeof mixtureHistorySchema>;
export const totalWeightUnits = (entries: readonly MixtureEntry[]) => entries.reduce((sum, item) => sum + gramsToUnits(item.grams), 0);
export const totalWeight = (entries: readonly MixtureEntry[]) => totalWeightUnits(entries) / 100;
export function ingredientPercentages(entries: readonly MixtureEntry[]) {
  const units = entries.map((entry) => gramsToUnits(entry.grams)); const total = units.reduce((sum, value) => sum + value, 0);
  if (!total) return [];
  // Largest remainders at 0.1% precision keep the displayed composition at 100%.
  const fractions = units.map((value) => value * 1000 / total); const rounded = fractions.map(Math.floor);
  const order = fractions.map((value, index) => ({ index, remainder: value - rounded[index]! })).sort((a,b) => b.remainder - a.remainder || a.index - b.index);
  const remaining = 1000 - rounded.reduce((sum, value) => sum + value, 0);
  for (let index = 0; index < remaining; index++) rounded[order[index]!.index]!++;
  return entries.map((entry, index) => ({ key: ingredientKey(entry), percent: rounded[index]! / 10, fraction: units[index]! / total }));
}
export function createDraft(id: string = crypto.randomUUID(), now = new Date().toISOString()): MixtureDraft { return { schemaVersion: 1, id, entries: [], createdAt: now, updatedAt: now }; }
const stamp = (draft: MixtureDraft, now: string) => now < draft.createdAt ? draft.createdAt : now;
function withEntries(draft: MixtureDraft, entries: MixtureEntry[], now: string, preserveBlend = false): MixtureDraft {
  if (entries.length > LAB_LIMITS.maxIngredients) throw new MixtureError('ingredientCount');
  if (totalWeight(entries) > LAB_LIMITS.maxTotalGrams) throw new MixtureError('totalLimit');
  const next = { ...draft, entries, updatedAt: stamp(draft, now) };
  if (!preserveBlend) delete next.blend;
  return next;
}
export function addIngredient(draft: MixtureDraft, entry: MixtureEntry, now = new Date().toISOString()) {
  const key = ingredientKey(entry); const amount = gramsToUnits(entry.grams); const previous = draft.entries.find((item) => ingredientKey(item) === key);
  const grams = ((previous ? gramsToUnits(previous.grams) : 0) + amount) / 100; gramsToUnits(grams);
  const entries = previous ? draft.entries.map((item) => ingredientKey(item) === key ? { ...item, grams } : item) : [...draft.entries, { ...entry, grams }];
  return withEntries(draft, entries, now, true);
}
export function mixingStatus(draft: MixtureDraft): 'empty' | 'unmixed' | 'mixed' | 'needs-remixing' {
  if (!draft.entries.length) return 'empty';
  if (!draft.blend) return 'unmixed';
  return compositionFingerprint(draft.entries) === compositionFingerprint(draft.blend.entries) ? 'mixed' : 'needs-remixing';
}
/** One presentation history entry at successful completion; never change quantities. */
export function mixMixture(draft: MixtureDraft, expectedComposition: string, now = new Date().toISOString()): MixtureDraft {
  if (draft.entries.length < 2 || compositionFingerprint(draft.entries) !== expectedComposition || mixingStatus(draft) === 'mixed') return draft;
  return { ...draft, blend: { version: 1, entries: draft.entries.map((entry) => ({ ...entry })) }, updatedAt: stamp(draft, now) };
}
export function updateIngredient(draft: MixtureDraft, key: string, grams: number, now = new Date().toISOString()) {
  const amount = gramsToUnits(grams); const previous = draft.entries.find((item) => ingredientKey(item) === key);
  if (!previous) throw new MixtureError('missingIngredient');
  if (gramsToUnits(previous.grams) === amount) return draft;
  return withEntries(draft, draft.entries.map((item) => ingredientKey(item) === key ? { ...item, grams: amount / 100 } : item), now);
}
export function removeIngredient(draft: MixtureDraft, key: string, now = new Date().toISOString()) { const entries = draft.entries.filter((item) => ingredientKey(item) !== key); return entries.length === draft.entries.length ? draft : withEntries(draft, entries, now); }
export const resetMixture = (_draft: MixtureDraft, now = new Date().toISOString(), id: string = crypto.randomUUID()) => createDraft(id, now);
export function commitMixture(history: MixtureHistory, draft: MixtureDraft): MixtureHistory {
  if (draft === history.present) return history;
  return { past: [...history.past, history.present].slice(-LAB_LIMITS.history), present: draft, future: [] };
}
export function undoMixture(history: MixtureHistory, now = new Date().toISOString()): MixtureHistory {
  const previous = history.past.at(-1); if (!previous) return history;
  return { past: history.past.slice(0,-1), present: { ...previous, updatedAt: stamp(previous, now) }, future: [history.present, ...history.future].slice(0,LAB_LIMITS.history) };
}
export function redoMixture(history: MixtureHistory, now = new Date().toISOString()): MixtureHistory {
  const next = history.future[0]; if (!next) return history;
  return { past: [...history.past, history.present].slice(-LAB_LIMITS.history), present: { ...next, updatedAt: stamp(next, now) }, future: history.future.slice(1) };
}
export function reconcileMixture(history: MixtureHistory, available: ReadonlySet<string>) {
  let removed = 0;
  const clean = (draft: MixtureDraft) => { const entries = draft.entries.filter((entry) => available.has(ingredientKey(entry))); removed += draft.entries.length - entries.length; if (entries.length === draft.entries.length) return draft; const next = { ...draft, entries }; delete next.blend; return next; };
  const present = clean(history.present); const past = history.past.map(clean); const future = history.future.map(clean);
  const appearance = (draft: MixtureDraft) => JSON.stringify([draft.entries, draft.blend]);
  return { history: removed ? { past: past.filter((draft,index) => appearance(draft) !== appearance(past[index+1] ?? present)), present, future: future.filter((draft,index) => appearance(draft) !== appearance(index ? future[index-1]! : present)) } : history, removed };
}
export const validateDraft = (value: unknown) => mixtureDraftSchema.safeParse(value);
export function serializeMixture(history: MixtureHistory) {
  const bounded=mixtureHistorySchema.parse(history);let value=JSON.stringify(bounded);
  // Base snapshots make large histories bigger. Keep the nearest undo/redo states
  // within the same restore bound, without mutating the in-memory history.
  while(value.length>LAB_LIMITS.storageCharacters&&(bounded.past.length||bounded.future.length)) {
    if(bounded.past.length>=bounded.future.length)bounded.past.shift();else bounded.future.pop();
    value=JSON.stringify(bounded);
  }
  return value;
}
export function restoreMixture(value: string): { status: 'restored'; history: MixtureHistory; mixingReset?: boolean } | { status: 'invalid' | 'futureVersion' } {
  if (value.length > LAB_LIMITS.storageCharacters) return { status: 'invalid' };
  try {
    const data: unknown = JSON.parse(value);
    if (!data || typeof data !== 'object' || !('present' in data)) return { status: 'invalid' };
    const candidates = [data.present, ...('past' in data && Array.isArray(data.past) ? data.past : []), ...('future' in data && Array.isArray(data.future) ? data.future : [])];
    let mixingReset = false;
    for (const candidate of candidates) {
      if (!candidate || typeof candidate !== 'object') continue;
      if ('schemaVersion' in candidate && candidate.schemaVersion !== 1) return { status: 'futureVersion' };
      if ('blend' in candidate) {
        const blend = blendSchema.safeParse(candidate.blend);
        const entries = z.array(mixtureEntrySchema).max(LAB_LIMITS.maxIngredients).safeParse('entries' in candidate ? candidate.entries : null);
        if (!blend.success || !entries.success || !validBlendBase(entries.data, blend.data.entries)) { delete candidate.blend; mixingReset = true; }
      }
    }
    const result = mixtureHistorySchema.safeParse(data);
    return result.success ? { status: 'restored', history: result.data, ...(mixingReset ? { mixingReset: true } : {}) } : { status: 'invalid' };
  } catch { return { status: 'invalid' }; }
}
