import { useEffect, useLayoutEffect, useMemo, useReducer, type ReactNode } from 'react';
import { validateRecipeEntries, AssistantValidationError, ingredientKey, addIngredient, updateIngredient, removeIngredient, undoMixture, redoMixture, resetMixture, commitMixture, reconcileMixture, createDraft, mixMixture, MixtureError, type MixtureHistory, type MixtureErrorCode } from '@saucelab/shared';
import { useAuth } from '../auth/authContext';
import { useCatalog } from '../products/catalogContext';
import { labIngredients } from './ingredients';
import { MixtureContext, type MixtureCommand, type MixtureContextValue } from './mixtureContext';
import { loadDraft, persistDraft, removeDraft, clearOtherAccountDrafts, draftStorageKey, type DraftNotice } from './storage';

interface State { history:MixtureHistory; notice:DraftNotice; error:MixtureErrorCode|null; message:MixtureContextValue['message']; sequence:number; guest:MixtureHistory|null; dirty:boolean; pendingGuestRemoval:boolean; application:{token:string;before:MixtureHistory;entries:import('@saucelab/shared').MixtureEntry[];accepted:number}|null; applicationError:MixtureContextValue['applicationError'] }
type Action = {type:'command';command:MixtureCommand;now:string;id:string;available:ReadonlySet<string>;ready:boolean} | {type:'reconcile';available:ReadonlySet<string>} | {type:'storageFailed'} | {type:'guestRemoved'} | {type:'dismiss'} | {type:'resolveGuest';useGuest:boolean} | {type:'clearPrivate';history:MixtureHistory};
function initial({scope,transfer}:{scope:string;transfer:boolean}):State {
  const loaded=loadDraft(scope); const guest=transfer?loadDraft('guest'):null; const importGuest=Boolean(guest?.history.present.entries.length)&&!loaded.history.present.entries.length;
  return {history:importGuest?guest!.history:loaded.history,notice:importGuest?'guestImported':loaded.notice,error:null,message:null,sequence:0,guest:!importGuest&&guest?.history.present.entries.length?guest.history:null,dirty:importGuest,pendingGuestRemoval:importGuest,application:null,applicationError:null};
}
function reducer(state:State,action:Action):State {
  if(action.type==='dismiss')return {...state,notice:null,error:null};
  if(action.type==='storageFailed')return state.notice==='storageUnavailable'?state:{...state,notice:'storageUnavailable'};
  if(action.type==='guestRemoved')return {...state,pendingGuestRemoval:false};
  if(action.type==='clearPrivate')return {...state,history:action.history,guest:null,dirty:false,message:null,pendingGuestRemoval:false,application:null,applicationError:null};
  if(action.type==='resolveGuest')return {...state,history:action.useGuest&&state.guest?state.guest:state.history,guest:null,notice:action.useGuest?'guestImported':state.notice,dirty:true,pendingGuestRemoval:action.useGuest};
  const reconciled=reconcileMixture(state.history,action.available);
  if(action.type==='reconcile')return reconciled.removed?{...state,history:reconciled.history,notice:'catalogChanged',dirty:true,application:null,applicationError:state.application?{token:state.application.token,code:'catalogChanged'}:state.applicationError}:state;
  const command=action.command; let history=reconciled.history;
  if(command.type==='beginRecipe') {
    const reject=(code:NonNullable<MixtureContextValue['applicationError']>['code']):State=>({...state,applicationError:{token:command.token,code}});
    if(!action.ready||state.guest||state.application)return reject('busy');
    if(command.expectedDraft!==history.present)return reject('changed');
    try {
      const entries=validateRecipeEntries(command.entries,action.available);
      // One undo checkpoint exists immediately, including if navigation interrupts the queue.
      if(command.operation==='additive'){let check=history.present;for(const entry of entries)check=addIngredient(check,entry,action.now);}
      const next=command.operation==='additive'?{past:[...history.past,history.present].slice(-30),present:history.present,future:[]}:commitMixture(history,resetMixture(history.present,action.now,action.id));
      return {...state,history:next,application:{token:command.token,before:history,entries,accepted:0},applicationError:null,dirty:true,message:null,error:null};
    } catch(error) {return reject(error instanceof AssistantValidationError?error.code==='unknownIngredient'?'unknownIngredient':'invalidProposal':'invalidProposal');}
  }
  if(command.type==='finishRecipe') {
    const application=state.application;
    if(!application||application.token!==command.token)return state;
    if(!command.cancelled&&application.accepted!==application.entries.length)return state;
    return {...state,history:command.cancelled&&!application.accepted?reconcileMixture(application.before,action.available).history:history,application:null,dirty:true,message:null,sequence:state.sequence+1};
  }
  if(state.application) {
    const application=state.application;
    if(command.type!=='add'||command.applicationToken!==application.token)return state;
    try {
      const expected=application.entries[application.accepted];
      if(!expected||ingredientKey(expected)!==command.ingredient.key||expected.grams!==command.grams||!action.available.has(command.ingredient.key))throw new Error('Invalid queued addition');
      const present=addIngredient(history.present,expected,action.now);
      // Quantities still commit exactly once at pour acceptance. History groups this proposal.
      return {...state,history:{...history,present},application:{...application,accepted:application.accepted+1},dirty:true,error:null,message:'added',sequence:state.sequence+1};
    } catch {return {...state,applicationError:{token:application.token,code:'invalidProposal'}};}
  }
  if(command.type==='add'&&command.applicationToken)return state;
  try {
    if(command.type==='add') { if(!action.available.has(command.ingredient.key))throw new MixtureError('missingIngredient'); history=commitMixture(history,addIngredient(history.present,{ingredientId:command.ingredient.id,sourceType:command.ingredient.sourceType,grams:command.grams},action.now)); }
    else if(command.type==='update')history=commitMixture(history,updateIngredient(history.present,command.key,command.grams,action.now));
    else if(command.type==='remove')history=commitMixture(history,removeIngredient(history.present,command.key,action.now));
    else if(command.type==='undo')history=undoMixture(history,action.now);
    else if(command.type==='redo')history=redoMixture(history,action.now);
    else if(command.type==='mix') { if(command.draftId!==history.present.id)return state;history=commitMixture(history,mixMixture(history.present,command.composition,action.now)); }
    else if(history.present.entries.length)history=commitMixture(history,resetMixture(history.present,action.now,action.id));
    if(history===state.history)return state;
    const message={add:'added',update:'updated',remove:'removed',undo:'undone',redo:'redone',reset:'resetDone',mix:'mixed'} as const;
    return {...state,history,error:null,message:message[command.type],sequence:state.sequence+1,dirty:true};
  } catch(error) { return {...state,error:error instanceof MixtureError?error.code:'invalidQuantity',message:null,sequence:state.sequence+1}; }
}
export function MixtureProvider({children}:{children:ReactNode}) {
  const {user,status,signInVersion}=useAuth();
  const scope=user?`account:${user.id}`:'guest';
  return <ScopedMixtureProvider key={scope} scope={scope} authenticated={Boolean(user)} transfer={Boolean(user&&signInVersion)} authReady={status!=='loading'} identityKnown={status==='ready'}>{children}</ScopedMixtureProvider>;
}
function ScopedMixtureProvider({children,scope,authenticated,transfer,authReady,identityKnown}:{children:ReactNode;scope:string;authenticated:boolean;transfer:boolean;authReady:boolean;identityKnown:boolean}) {
  const catalog=useCatalog();const ingredients=useMemo(()=>labIngredients(catalog.products),[catalog.products]);const available=useMemo(()=>new Set(ingredients.map((item)=>item.key)),[ingredients]);
  const [state,dispatch]=useReducer(reducer,{scope,transfer},initial);
  const ready=authReady&&catalog.status!=='loading';
  useEffect(()=>{if(ready)dispatch({type:'reconcile',available});},[ready,available]);
  useEffect(()=>{if(identityKnown)clearOtherAccountDrafts(scope);},[identityKnown,scope]);
  // An intentional transfer already has validated stored quantities. Persist it
  // before paint/navigation even while catalog loading delays reconciliation.
  // Remove the guest copy only after successful account persistence, as before.
  // Ordinary restored drafts stay byte-for-byte untouched until a real change.
  useLayoutEffect(()=>{if(!state.dirty||(!ready&&!state.pendingGuestRemoval))return;if(!persistDraft(scope,state.history))dispatch({type:'storageFailed'});else if(state.pendingGuestRemoval){removeDraft('guest');dispatch({type:'guestRemoved'});}},[scope,state.history,state.dirty,state.pendingGuestRemoval,ready]);
  useEffect(()=>{if(!authenticated)return;const clear=(event:StorageEvent)=>{if(event.key===draftStorageKey(scope)&&event.newValue===null)dispatch({type:'clearPrivate',history:{past:[],present:createDraft(),future:[]}});};window.addEventListener('storage',clear);return()=>window.removeEventListener('storage',clear);},[authenticated,scope]);
  return <MixtureContext.Provider value={{...state,ingredients,ready,scope,recipeApplication:state.application?{token:state.application.token,accepted:state.application.accepted,total:state.application.entries.length}:null,guestConflict:Boolean(state.guest),dispatch(command){dispatch({type:'command',command,now:new Date().toISOString(),id:crypto.randomUUID(),available,ready});},dismiss(){dispatch({type:'dismiss'});},resolveGuest(useGuest){dispatch({type:'resolveGuest',useGuest});if(!useGuest)removeDraft('guest');}}}>{children}</MixtureContext.Provider>;
}
