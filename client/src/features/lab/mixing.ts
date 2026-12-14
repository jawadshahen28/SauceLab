import { compositionFingerprint, ingredientKey, mixingStatus, totalWeight, type MixtureDraft, type MixtureEntry } from '@saucelab/shared';
import type { LabIngredient } from './ingredients.js';
import { depositScale, visualProfile } from './pouring.js';
import { BOWL_STIR_AREA, BOWL_SURFACE, bowlFloorY, bowlSurfaceRadii } from './bowlGeometry.js';

export type MixingMode = 'automatic' | 'manual';
export const MIX_DURATION = 4000; // Artistic interaction time, not a measured culinary duration.
export const TAU = Math.PI * 2;
export const smooth = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };
export function mixFrame(progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  return { phase: p === 1 ? 'completed' : p < .16 ? 'entering' : p < .82 ? 'stirring' : p < .9 ? 'settling' : 'exiting', blend: smooth((p - .16) / .66),
    angle: -Math.PI / 2 + TAU * 3.2 * (1 - Math.pow(1 - Math.max(0, Math.min(1, (p - .16) / .74)), 1.4)) } as const;
}
export function spoonPose(grams: number, progress: number, angle: number) {
  const enter = smooth(progress / .16), exit = smooth((progress - .9) / .1);
  const radius = Math.max(18, Math.min(94, depositScale(grams) * 190));
  const { ry } = bowlSurfaceRadii(depositScale(grams));
  const centerY = bowlFloorY(BOWL_SURFACE.centerX) - ry - 5;
  return { x: BOWL_SURFACE.centerX + Math.cos(angle) * radius + (1 - enter + exit) * 95,
    y: centerY + Math.sin(angle) * Math.max(3, Math.min(14, radius * .16)) - (1 - enter + exit) * 135,
    rotation: Math.sin(angle) * 7 - 9, opacity: enter * (1 - exit) };
}
export interface MixingOperation { id: number; draftId: string; composition: string; entries: readonly MixtureEntry[]; base: readonly MixtureEntry[]; mode: MixingMode }
export interface MixingPresentation { operation: MixingOperation; progress: number; angle: number }
export class MixingController {
  private sequence = 0;
  operation: MixingOperation | null = null;
  accept(draft: MixtureDraft, mode: MixingMode) {
    if (this.operation || draft.entries.length < 2 || mixingStatus(draft) === 'mixed') return null;
    this.operation = { id: ++this.sequence, draftId: draft.id, composition: compositionFingerprint(draft.entries), entries: draft.entries, base: draft.blend?.entries ?? [], mode };
    return this.operation;
  }
  finish(id: number, commit: (operation: MixingOperation) => void) {
    const operation = this.operation;
    if (!operation || operation.id !== id) return false;
    this.operation = null; // Release synchronously before the one completion command.
    commit(operation);
    return true;
  }
  cancel(id: number) { if (this.operation?.id !== id) return false; this.operation = null; return true; }
}

/** Meaningful angular travel in a generous ellipse; 2.25 revolutions in either direction. */
export class ManualStirrer {
  private previous: { angle: number; x: number; y: number } | null = null;
  distance = 0;
  angle = -Math.PI / 2;
  get progress() { return Math.min(1, this.distance / (TAU * 2.25)); }
  release() { this.previous = null; }
  move(x: number, y: number) {
    const nx = (x - BOWL_STIR_AREA.centerX) / BOWL_STIR_AREA.radiusX;
    const ny = (y - BOWL_STIR_AREA.centerY) / BOWL_STIR_AREA.radiusY;
    const radius = Math.hypot(nx, ny);
    if (!Number.isFinite(radius) || radius < .22) { this.release(); return this.progress; }
    const angle = Math.atan2(ny, nx), previous = this.previous;
    if (!previous) { this.previous = { angle, x: nx, y: ny }; this.angle = angle; return this.progress; }
    const delta = Math.atan2(Math.sin(angle - previous.angle), Math.cos(angle - previous.angle));
    if (Math.abs(delta) > .8) { this.previous = { angle, x: nx, y: ny }; return this.progress; }
    if (Math.abs(delta) < .035 || Math.hypot(nx - previous.x, ny - previous.y) < .035) return this.progress;
    this.distance += Math.abs(delta); this.angle = angle; this.previous = { angle, x: nx, y: ny };
    return this.progress;
  }
}

export { estimateVisualColor } from '@saucelab/shared';
export function blendTexture(entries: readonly MixtureEntry[], ingredients: readonly LabIngredient[]) {
  const weights = { thick: 0, medium: 0, light: 0, dry: 0 }; let unknown = 0;
  for (const entry of entries) { const ingredient = ingredients.find((item) => item.key === ingredientKey(entry)); if (ingredient) weights[visualProfile(ingredient).flow] += entry.grams; else unknown += entry.grams; }
  const total = totalWeight(entries), dryOnly = total > 0 && unknown === 0 && Math.abs(weights.dry - total) < 1e-8;
  return { dryOnly, dryFraction: total ? weights.dry / total : 0, gloss: dryOnly ? .08 : .25 + (total ? (.35 * weights.thick + .2 * weights.medium + .05 * weights.light) / total : 0) };
}
/** Subtract only a validated, reconstructable base; transient pour amounts may be fractional. */
export function separateDeposits(entries: readonly MixtureEntry[], base: readonly MixtureEntry[]) {
  const amounts = new Map(base.map((entry) => [ingredientKey(entry), entry.grams]));
  return entries.flatMap((entry) => { const grams = entry.grams - (amounts.get(ingredientKey(entry)) ?? 0); return grams > 1e-8 ? [{ ...entry, grams }] : []; });
}
