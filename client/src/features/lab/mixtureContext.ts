import { createContext, useContext } from 'react';
import type { MixtureHistory, MixtureDraft, MixtureEntry, MixtureErrorCode } from '@saucelab/shared';
import type { LabIngredient } from './ingredients';
import type { DraftNotice } from './storage';
export type RecipeApplicationErrorCode = 'invalidProposal' | 'unknownIngredient' | 'busy' | 'changed' | 'catalogChanged';
export type MixtureCommand = { type:'add'; ingredient:LabIngredient; grams:number; applicationToken?:string } | {type:'update';key:string;grams:number} | {type:'remove';key:string} | {type:'mix';draftId:string;composition:string} | {type:'undo'|'redo'|'reset'} | {type:'beginRecipe';operation?:'additive'|'new-batch';token:string;entries:MixtureEntry[];expectedDraft:MixtureDraft} | {type:'finishRecipe';token:string;cancelled:boolean};
export interface MixtureContextValue { history:MixtureHistory; ingredients:readonly LabIngredient[]; ready:boolean; scope:string; notice:DraftNotice; error:MixtureErrorCode|null; message:'added'|'updated'|'removed'|'undone'|'redone'|'resetDone'|'mixed'|null; sequence:number; dispatch:(command:MixtureCommand)=>void; dismiss:()=>void; guestConflict:boolean; resolveGuest:(useGuest:boolean)=>void; recipeApplication:{token:string;accepted:number;total:number}|null; applicationError:{token:string;code:RecipeApplicationErrorCode}|null }
export const MixtureContext = createContext<MixtureContextValue|null>(null);
export function useMixture() { const value=useContext(MixtureContext);if(!value)throw new Error('Missing MixtureProvider');return value; }
