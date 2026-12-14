import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addIngredient, createDraft, commitMixture, totalWeight, undoMixture, redoMixture, type MixtureHistory, seedProducts } from '@saucelab/shared';
import { labIngredients } from '../../client/src/features/lab/ingredients.js';
import { PourController, bottlePose, visualProfile, pourDuration, pourFrame, depositScale, stableSeed, presentedEntries } from '../../client/src/features/lab/pouring.js';
const ingredients=labIngredients(seedProducts);const sauce=ingredients.find((item)=>item.id==='barbecue')!;
test('pour acceptance commits precise grams once; duplicate, finish and stale events cannot add more',()=>{
 const controller=new PourController();let history:MixtureHistory={past:[],present:createDraft(),future:[]};let commits=0;
 const commit=()=>{history=commitMixture(history,addIngredient(history.present,{ingredientId:sauce.id,sourceType:sauce.sourceType,grams:.1}));commits++;};
 const first=controller.accept(sauce,.1,history.present,commit)!;assert.equal(commits,1);assert.equal(totalWeight(history.present.entries),.1);assert.equal(controller.accept(sauce,.1,history.present,commit),null);assert.equal(commits,1);
 assert.equal(controller.finish(first.id),true);assert.equal(controller.finish(first.id),false);assert.equal(commits,1);assert.equal(history.past.length,1);
 const second=controller.accept(sauce,.1,history.present,commit)!;assert.equal(controller.finish(first.id),false);assert.equal(controller.operation?.id,second.id);controller.finish(second.id);assert.equal(commits,2);assert.equal(history.present.entries.length,1);assert.equal(totalWeight(history.present.entries),.2);assert.equal(history.past.length,2);
 history=undoMixture(history);assert.equal(totalWeight(history.present.entries),.1);history=redoMixture(history);assert.equal(totalWeight(history.present.entries),.2);
});
test('invalid or excessive pour never commits or leaves a controller locked; commit failures release it',()=>{
 const controller=new PourController();let commits=0;for(const grams of [-1,0,NaN,Infinity,.001,5001])assert.throws(()=>controller.accept(sauce,grams,createDraft(),()=>commits++));assert.equal(controller.operation,null);assert.equal(commits,0);
 assert.throws(()=>controller.accept(sauce,25,createDraft(),()=>{throw new Error('Failure');}));assert.equal(controller.operation,null);
});
test('interruption releases presentation while the accepted quantity and one history entry remain',()=>{
 const controller=new PourController();let history:MixtureHistory={past:[],present:createDraft(),future:[]};const operation=controller.accept(sauce,25,history.present,()=>{history=commitMixture(history,addIngredient(history.present,{ingredientId:sauce.id,sourceType:sauce.sourceType,grams:25}));})!;
 assert.equal(presentedEntries(operation,0).length,0);assert.ok(Math.abs(presentedEntries(operation,.55)[0]!.grams-12.5)<1e-8);assert.equal(presentedEntries(operation,1)[0]!.grams,25);assert.equal(totalWeight(history.present.entries),25);controller.finish(operation.id);assert.equal(history.past.length,1);assert.equal(totalWeight(history.present.entries),25);
});
test('timeline, bounded duration, anchors and small-deposit scaling are deterministic visual parameters',()=>{
 assert.equal(pourFrame(0).phase,'preparing');assert.equal(pourFrame(.12).phase,'moving');assert.equal(pourFrame(.3).phase,'tilting');assert.equal(pourFrame(.5).phase,'pouring');assert.equal(pourFrame(.75).phase,'settling');assert.equal(pourFrame(.9).phase,'returning');assert.equal(pourFrame(1).phase,'completed');
 assert.ok(pourDuration(.01)>=1.2);assert.ok(pourDuration(5000)<=2.5);assert.equal(depositScale(0),0);assert.ok(depositScale(25)<.15);assert.ok(depositScale(260)>depositScale(25));assert.equal(depositScale(10000),1);assert.equal(stableSeed(sauce.key),stableSeed(sauce.key));
 for(const ingredient of ingredients){const profile=visualProfile(ingredient);const rest=bottlePose(profile,0);const returning=bottlePose(profile,1);assert.deepEqual(returning,rest);for(const time of [0,.1,.3,.5,.7,.85,1]){const pose=bottlePose(profile,time);assert.ok(Number.isFinite(pose.nozzle.x));assert.ok(pose.nozzle.x>0&&pose.nozzle.x<640);assert.ok(pose.nozzle.y>0&&pose.nozzle.y<288);} }
 assert.equal(visualProfile(ingredients.find((item)=>item.id==='mayonnaise')!).flow,'thick');assert.equal(visualProfile(ingredients.find((item)=>item.id==='proposed-paprika')!).flow,'dry');assert.equal(visualProfile(ingredients.find((item)=>item.id==='proposed-honey')!).flow,'thick');assert.equal(visualProfile(ingredients.find((item)=>item.id==='proposed-water')!).flow,'light');
});
