import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDraft, addIngredient, updateIngredient, removeIngredient, totalWeight, ingredientPercentages, ingredientKey, LAB_LIMITS, gramsToUnits, MixtureError, validateDraft, commitMixture, undoMixture, redoMixture, resetMixture, serializeMixture, restoreMixture, reconcileMixture, type MixtureHistory, type MixtureEntry } from '@saucelab/shared';
import { loadDraft, persistDraft, removeDraft, clearOtherAccountDrafts, draftStorageKey } from '../../client/src/features/lab/storage.js';
const ketchup:MixtureEntry={ingredientId:'ketchup',sourceType:'progress-product',grams:25};
const spice:MixtureEntry={ingredientId:'proposed-paprika',sourceType:'supporting-ingredient',grams:.25};
const empty=():MixtureHistory=>({past:[],present:createDraft(),future:[]});
class MemoryStorage implements Storage { data=new Map<string,string>(); get length(){return this.data.size;}clear(){this.data.clear();}getItem(key:string){return this.data.get(key)??null;}key(index:number){return [...this.data.keys()][index]??null;}removeItem(key:string){this.data.delete(key);}setItem(key:string,value:string){this.data.set(key,String(value));} }
const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
beforeEach(()=>Object.defineProperty(globalThis,'localStorage',{configurable:true,value:new MemoryStorage()}));
after(()=>{if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else Reflect.deleteProperty(globalThis,'localStorage');});

test('adding, merging and immutable quantity updates use stable source/ID keys',()=>{
 const base=createDraft();const first=addIngredient(base,ketchup);const second=addIngredient(first,ketchup);assert.equal(base.entries.length,0);assert.equal(first.entries[0]!.grams,25);assert.equal(second.entries.length,1);assert.equal(second.entries[0]!.grams,50);
 const updated=updateIngredient(second,ingredientKey(ketchup),.3);assert.equal(updated.entries[0]!.grams,.3);assert.equal(second.entries[0]!.grams,50);assert.equal(updateIngredient(updated,ingredientKey(ketchup),.3),updated);
 assert.equal(removeIngredient(updated,ingredientKey(ketchup)).entries.length,0);assert.equal(removeIngredient(updated,'missing'),updated);assert.throws(()=>updateIngredient(updated,'missing',20),MixtureError);
});
test('gram units handle decimals, Arabic/Turkish input and quantities beyond one bottle without floating point artifacts',()=>{
 let draft=addIngredient(createDraft(),{...ketchup,grams:.1});draft=addIngredient(draft,{...ketchup,grams:.2});draft=addIngredient(draft,spice);assert.equal(draft.entries[0]!.grams,.3);assert.equal(totalWeight(draft.entries),.55);
 assert.equal(gramsToUnits('١٢٫٥'),1250);assert.equal(gramsToUnits('12,50'),1250);assert.equal(gramsToUnits('۰٫۲۵'),25);assert.equal(addIngredient(createDraft(),{...ketchup,grams:760}).entries[0]!.grams,760);
});
test('malformed, negative, nonfinite and excessive quantities are rejected',()=>{
 for(const value of [-1,0,NaN,Infinity,-Infinity,null,undefined,'','NaN','Infinity','1e3','0x20','-1','1.000','1 2','0','.2',.001,5000.01])assert.throws(()=>gramsToUnits(value),MixtureError);
 let draft=addIngredient(createDraft(),{...ketchup,grams:5000});draft=addIngredient(draft,{...ketchup,ingredientId:'mayonnaise',grams:5000});assert.equal(totalWeight(draft.entries),10000);assert.throws(()=>addIngredient(draft,spice),(error:unknown)=>error instanceof MixtureError&&error.code==='totalLimit');assert.throws(()=>addIngredient(draft,ketchup),(error:unknown)=>error instanceof MixtureError&&error.code==='ingredientLimit');
});
test('empty totals and composition are safe; rounded percentages sum to exactly 100%',()=>{
 assert.equal(totalWeight([]),0);assert.deepEqual(ingredientPercentages([]),[]);
 const entries=[{...ketchup,grams:75},{...ketchup,ingredientId:'mayonnaise',grams:75},{...ketchup,ingredientId:'mustard',grams:110}];assert.equal(totalWeight(entries),260);const percentages=ingredientPercentages(entries);assert.equal(percentages.reduce((sum,item)=>sum+Math.round(item.percent*10),0),1000);assert.equal(percentages[2]!.fraction,110/260);
});
test('undo/redo restores committed changes and new branches discard redo',()=>{
 let history=empty();const initial=history.present;history=commitMixture(history,addIngredient(history.present,ketchup));history=commitMixture(history,addIngredient(history.present,spice));assert.equal(history.past.length,2);const undone=undoMixture(history);assert.equal(undone.present.entries.length,1);assert.equal(redoMixture(undone).present.entries.length,2);const changed=commitMixture(undone,updateIngredient(undone.present,ingredientKey(ketchup),12));assert.equal(changed.future.length,0);assert.equal(undoMixture(undoMixture(history)).present.id,initial.id);assert.equal(undoMixture(empty()).past.length,0);
});
test('reset creates an empty draft, preserves history and can be undone/redone',()=>{
 let history=empty();history=commitMixture(history,addIngredient(history.present,ketchup));const previous=history.present;history=commitMixture(history,resetMixture(history.present));assert.equal(history.present.entries.length,0);assert.notEqual(history.present.id,previous.id);assert.equal(undoMixture(history).present.entries[0]!.grams,25);assert.equal(redoMixture(undoMixture(history)).present.entries.length,0);
});
test('history is bounded and no-op edits do not add snapshots',()=>{
 let history=empty();history=commitMixture(history,addIngredient(history.present,ketchup));for(let index=1;index<45;index++)history=commitMixture(history,updateIngredient(history.present,ingredientKey(ketchup),index));assert.equal(history.past.length,LAB_LIMITS.history);assert.equal(commitMixture(history,updateIngredient(history.present,ingredientKey(ketchup),44)),history);
});
test('serialization restores validated drafts/history and contains no account/profile/auth values',()=>{
 let history=empty();history=commitMixture(history,addIngredient(history.present,ketchup));history=undoMixture(history);const restored=restoreMixture(serializeMixture(history));assert.equal(restored.status,'restored');if(restored.status==='restored')assert.deepEqual(restored.history,history);assert.equal(validateDraft(history.present).success,true);assert.deepEqual(Object.keys(history.present).sort(),['createdAt','entries','id','schemaVersion','updatedAt']);
});
test('untrusted stored data, unknown schema versions, extra fields and duplicate rows are handled',()=>{
 assert.equal(restoreMixture('{bad').status,'invalid');assert.equal(restoreMixture('x'.repeat(LAB_LIMITS.storageCharacters+1)).status,'invalid');const draft=addIngredient(createDraft(),ketchup);assert.equal(validateDraft({...draft,entries:[ketchup,ketchup]}).success,false);assert.equal(validateDraft({...draft,password:'not-allowed'}).success,false);assert.equal(restoreMixture(JSON.stringify({past:[],present:{...draft,schemaVersion:2},future:[]})).status,'futureVersion');assert.equal(restoreMixture(JSON.stringify({past:[],present:{...draft,entries:[{...ketchup,grams:-2}]},future:[]})).status,'invalid');
});
test('catalog changes remove unavailable identities from present, undo and redo without reviving them',()=>{
 let history=empty();history=commitMixture(history,addIngredient(history.present,ketchup));history=commitMixture(history,addIngredient(history.present,spice));history=undoMixture(history);const reconciled=reconcileMixture(history,new Set([ingredientKey(spice)]));assert.equal(reconciled.removed>0,true);for(const draft of [...reconciled.history.past,reconciled.history.present,...reconciled.history.future])assert.equal(draft.entries.some((entry)=>ingredientKey(entry)===ingredientKey(ketchup)),false);
});
test('draft storage scopes isolate accounts and account cleanup preserves guest/language/unrelated values',()=>{
 const guest=empty();guest.present=addIngredient(guest.present,ketchup);persistDraft('guest',guest);persistDraft('account:first',empty());persistDraft('account:second',empty());localStorage.setItem('saucelab.language','ar');localStorage.setItem('unrelated','preserve');clearOtherAccountDrafts('account:second');assert.equal(localStorage.getItem(draftStorageKey('account:first')),null);assert.notEqual(localStorage.getItem(draftStorageKey('guest')),null);assert.equal(loadDraft('guest').history.present.entries[0]!.grams,25);removeDraft('account:second');assert.equal(localStorage.getItem('saucelab.language'),'ar');assert.equal(localStorage.getItem('unrelated'),'preserve');
});
test('unavailable browser storage leaves a usable in-memory draft and reports failure safely',()=>{
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('Storage unavailable');}});assert.equal(loadDraft('guest').notice,'storageUnavailable');assert.equal(loadDraft('guest').history.present.entries.length,0);assert.equal(persistDraft('guest',empty()),false);assert.doesNotThrow(()=>removeDraft('guest'));
});
