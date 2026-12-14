import test from 'node:test';
import assert from 'node:assert/strict';
import { servingCost, packageGrams, quoteFromInput, purchaseAmount } from '../../client/src/features/lab/servingCost.js';
import type { MixtureEntry, PriceInput } from '@saucelab/shared';
const entries:MixtureEntry[]=[{sourceType:'progress-product',ingredientId:'mayonnaise',grams:60},{sourceType:'progress-product',ingredientId:'ketchup',grams:40}];
const prices:PriceInput[]=entries.map((e,i)=>({ingredientId:e.ingredientId,sourceType:e.sourceType,packagePrice:i?'100':'150',packageGrams:3000,currency:'TRY'}));
test('exact serving ratios, 100g/kg and optional packaging reproduce synthetic example',()=>{
 const r=servingCost(entries,prices,'TRY','20','');assert.equal(r.sauce,'0.87');assert.equal(r.total,'0.87');assert.equal(r.per100,'4.33');assert.equal(r.perKg,'43.33');assert.equal(r.packagingAmount,null);
 assert.equal(servingCost(entries,prices,'TRY','20','0.30').total,'1.17');
 assert.equal(servingCost(entries,prices,'TRY','30','').total,'1.30');assert.equal(servingCost(entries,prices,'TRY','30','0.30').total,'1.60');
 assert.equal(servingCost(entries,prices,'TRY','20','0').packagingAmount,'0');
});
test('unit conversion is exact at engine centigram precision',()=>{
 assert.equal(packageGrams('3','kg'),3000);assert.equal(packageGrams('3000','g'),3000);assert.equal(packageGrams('0.00001','kg'),.01);assert.equal(packageGrams('0.001','g'),null);assert.equal(packageGrams('100','g'),100);
 assert.equal(quoteFromInput(entries[0]!,{price:'150',weight:'3',unit:'kg'},'TRY')?.packageGrams,3000);
});
test('unknown and invalid inputs cannot create a stale or zero result',()=>{
 for(const value of ['', '-1','NaN','Infinity','1e3'])assert.equal(purchaseAmount(value),null);
 for(const value of ['', '0','-1','1e3','Infinity'])assert.equal(packageGrams(value,'g'),null);
 assert.equal(servingCost(entries,prices.slice(1),'TRY','20','').total,null);
 assert.equal(servingCost(entries,prices,'USD','20','').missing,2);
 assert.equal(servingCost(entries,prices,'TRY','20','-1').total,null);
 assert.equal(servingCost(entries,prices,'TRY','0','').total,null);
 assert.equal(servingCost([],[],'TRY','20','').total,null);
});
test('zero purchase prices are explicit and a new spice invalidates completeness',()=>{
 const zero=prices.map(p=>({...p,packagePrice:'0'}));assert.equal(servingCost(entries,zero,'TRY','20','').total,'0.00');
 assert.equal(servingCost([...entries,{ingredientId:'proposed-paprika',sourceType:'supporting-ingredient',grams:2}],prices,'TRY','20','').missing,1);
 const changed=[{...entries[0]!,grams:100},entries[1]!];assert.equal(servingCost(changed,prices,'TRY','20','').total,'0.90');
});
test('packaging is added before display rounding',()=>{
 const r=servingCost([{...entries[0]!,grams:100}],[{...prices[0]!,packagePrice:'0.014',packageGrams:1}],'TRY','1','0.004');assert.equal(r.sauce,'0.01');assert.equal(r.total,'0.02');
});
