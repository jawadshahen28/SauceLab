import { addIngredient, ingredientKey, productFlows, illustrativeFlow, type MixtureDraft, type MixtureEntry } from '@saucelab/shared';
import type { LabIngredient } from './ingredients.js';
import { BOWL_SURFACE, bowlFloorY, bowlSurfaceRadii } from './bowlGeometry.js';

export type FlowProfile = 'thick' | 'medium' | 'light' | 'dry';
export type PourPhase = 'idle' | 'preparing' | 'moving' | 'tilting' | 'pouring' | 'settling' | 'returning' | 'completed';
export interface VisualProfile { flow: FlowProfile; width: number; height: number; nozzle: { x: number; y: number }; rest: { x: number; y: number }; angle: number }
const bottle = { width: 143, height: 250, nozzle: { x: 0, y: 19 }, rest: { x: 82, y: 4 }, angle: -132 };
// Artistic presets only. These are neither measured viscosity nor physical bottle dimensions.
export const productVisuals: Readonly<Record<string, VisualProfile>> = Object.fromEntries(Object.entries(productFlows).map(([id,flow])=>[id,{...bottle,flow}]));
export function visualProfile(ingredient: LabIngredient): VisualProfile {
  if (ingredient.product) return productVisuals[ingredient.id] ?? {...bottle,flow:'medium'};
  const flow = illustrativeFlow(ingredient.id,ingredient.sourceType) ?? 'light';
  return { ...bottle, flow, width: 115, height: 165, nozzle: {x:0,y:35}, rest:{x:168,y:30}, angle:-125 };
}
export const pourDuration = (grams: number) => 1.55 + Math.min(.8, Math.log1p(grams) / 12);
export const depositScale = (grams: number) => grams <= 0 ? 0 : Math.min(1, Math.sqrt(grams / 1700));
export function stableSeed(value: string) { let seed=2166136261;for(const character of value)seed=Math.imul(seed^character.charCodeAt(0),16777619);return seed>>>0; }
export function depositPosition(key: string, grams: number, dry = false) {
  const seed = stableSeed(key);
  const offset = ((seed % 137) - 68) / 68 * BOWL_SURFACE.maxDepositOffset;
  const x = BOWL_SURFACE.centerX + offset;
  const floorY = bowlFloorY(x);
  const { ry } = bowlSurfaceRadii(depositScale(grams), dry);
  return { x, y: floorY - ry, floorY };
}
const smooth = (value:number) => { const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t); };
export function pourFrame(progress:number) {
  const p=Math.max(0,Math.min(1,progress));
  const phase:PourPhase=p===1?'completed':p<.07?'preparing':p<.24?'moving':p<.38?'tilting':p<.72?'pouring':p<.8?'settling':'returning';
  const returning=smooth((p-.8)/.2);
  return { phase, move:smooth((p-.07)/.17)*(1-returning), tilt:smooth((p-.24)/.14)*(1-returning), deposited:smooth((p-.38)/.34), stream:Math.min(smooth((p-.38)/.06),1-smooth((p-.68)/.05)) };
}
export function bottlePose(profile:VisualProfile,progress:number) {
  const frame=pourFrame(progress);const x=profile.rest.x+(286-profile.rest.x)*frame.move;const y=profile.rest.y+(171-profile.rest.y)*smooth((frame.tilt-.5)/.5);const angle=profile.angle*frame.tilt;
  const radians=angle*Math.PI/180;const nozzle={x:x+profile.nozzle.x*Math.cos(radians)-profile.nozzle.y*Math.sin(radians),y:y+profile.nozzle.x*Math.sin(radians)+profile.nozzle.y*Math.cos(radians)};
  return {x,y,angle,nozzle};
}
export interface PourOperation { id:number; ingredient:LabIngredient; grams:number; before:readonly MixtureEntry[]; after:readonly MixtureEntry[]; draftId:string }
/** Exactly one commit at acceptance. Completion/cancellation only release presentation resources. */
export class PourController {
  private sequence=0;
  operation:PourOperation|null=null;
  accept(ingredient:LabIngredient,grams:number,draft:MixtureDraft,commit:()=>void) {
    if(this.operation)return null;
    const after=addIngredient(draft,{ingredientId:ingredient.id,sourceType:ingredient.sourceType,grams});
    const operation={id:++this.sequence,ingredient,grams,before:draft.entries,after:after.entries,draftId:draft.id};
    this.operation=operation;
    try { commit(); } catch(error) { this.operation=null;throw error; }
    return operation;
  }
  finish(id:number) { if(this.operation?.id!==id)return false;this.operation=null;return true; }
}
export function presentedEntries(operation:PourOperation,progress:number):MixtureEntry[] {
  const fraction=pourFrame(progress).deposited;const key=operation.ingredient.key;
  const previous=operation.before.find((entry)=>ingredientKey(entry)===key)?.grams??0;
  // Transient render weights only; precise authoritative state was committed once at acceptance.
  return operation.after.flatMap((entry)=>ingredientKey(entry)!==key?[entry]:previous+operation.grams*fraction>0?[{...entry,grams:previous+operation.grams*fraction}]:[]);
}
