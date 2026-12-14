import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMixture, analyzeCost, analysisRequestSchema, analysisResultSchema, currencyDigits, defaultProfiles, defaultProfileMap, ingredientProfileSchema, sensoryDimensions, unknownIngredientLabelData, userPriceRecord, type IngredientProfile, type MixtureEntry, type PriceInput } from '@saucelab/shared';
import { estimateVisualColor } from '../../client/src/features/lab/mixing.js';
import { labIngredients } from '../../client/src/features/lab/ingredients.js';
import { seedProducts } from '@saucelab/shared';

const entry = (ingredientId:string,grams=50,sourceType:MixtureEntry['sourceType']='progress-product'):MixtureEntry => ({ingredientId,grams,sourceType});
const run = (entries:MixtureEntry[],profiles?:IngredientProfile[]) => analyzeMixture({entries},profiles?{profiles}:{});
const profile = (id:string) => structuredClone(defaultProfileMap.get(`progress-product:${id}`)!);
const price = (id:string,packagePrice='3.80',currency:PriceInput['currency']='USD',packageGrams=380):PriceInput => ({ingredientId:id,sourceType:'progress-product',packagePrice,packageGrams,currency});

test('empty analysis has no fabricated scores, categories, notes, color or cost',()=>{
  const result=run([]);assert.equal(result.status,'empty');assert.equal(result.totalGrams,0);assert.deepEqual(result.dominantNotes,[]);assert.equal(result.heat.category,null);assert.equal(result.color.color,null);assert.equal(result.cost.total,null);
  for(const dimension of sensoryDimensions){assert.equal(result.sensory[dimension].score,null);assert.equal(result.sensory[dimension].interval,null);}
});
test('single ingredient retains heuristic intensities and field provenance',()=>{
  const result=run([entry('mayonnaise')]);assert.equal(result.sensory.creaminess.score,9);assert.equal(result.status,'provisional');assert.equal(result.sensory.heat.score,0);assert.equal(result.heat.category,'mild');assert.equal(result.sensory.sweetness.contributions[0]!.provenance.sourceType,'heuristic');assert.equal(result.sensory.creaminess.coverage.heuristic,1);
});
test('multiple ingredients use actual gram-weighted means',()=>{
  const result=run([entry('mayonnaise',50),entry('hot-chili',30),entry('mustard',20)]);
  assert.equal(result.totalGrams,100);assert.equal(result.sensory.creaminess.score,4.9);assert.equal(result.sensory.heat.score,3.6);assert.equal(result.heat.chili.score,2.4);assert.deepEqual(result.heat.characters,['chili','mustard']);assert.equal(result.heat.category,'medium');
});
test('same input and profile versions are deterministic and independent of input/profile ordering',()=>{
  const entries=[entry('mayonnaise'),entry('barbecue',25)];const first=run(entries);assert.deepEqual(run(entries),first);assert.deepEqual(run([...entries].reverse(),[...defaultProfiles].reverse()),first);assert.equal(analysisResultSchema.safeParse(first).success,true);
});
test('hundredth-gram inputs preserve decimal arithmetic and ratio scale invariance',()=>{
  const entries=[entry('mayonnaise',.1),entry('hot-chili',.2)],a=run(entries),b=run(entries.map((e)=>({...e,grams:e.grams*100})));
  assert.equal(a.totalGrams,.3);for(const dimension of sensoryDimensions){assert.equal(a.sensory[dimension].score,b.sensory[dimension].score);assert.deepEqual(a.sensory[dimension].coverage,b.sensory[dimension].coverage);assert.deepEqual(a.sensory[dimension].interval,b.sensory[dimension].interval);}assert.equal(a.color.color,b.color.color);
});
test('centigram coverage stays exactly complete without float conversion, including 0.29 g',()=>{
  for(const units of [...Array.from({length:100},(_,index)=>index+1),113,10001,499999,500000]){
    const result=analyzeMixture({entries:[entry('mayonnaise',units/100)],prices:[price('mayonnaise')]});
    for(const dimension of sensoryDimensions){assert.equal(result.sensory[dimension].coverage.known,1);assert.equal(result.sensory[dimension].coverage.unknown,0);}
    assert.equal(result.color.coverage,1);assert.equal(result.texture.coverage,1);assert.equal(result.cost.coverage,1);assert.equal(result.heat.limited,false);
  }
  assert.equal(run([entry('proposed-paprika',.29,'supporting-ingredient')]).texture.description,'dry-blend');
});
test('missing values are excluded from means and bounded as unknown full-mixture contributions',()=>{
  const result=run([entry('mexicano',50),entry('mayonnaise',50)]),sweet=result.sensory.sweetness;
  assert.equal(sweet.score,1);assert.equal(sweet.coverage.known,.5);assert.equal(sweet.coverage.unknown,.5);assert.deepEqual(sweet.interval,[0,6.5]);assert.equal(sweet.category,null);assert.equal(sweet.status,'partially-supported');assert.deepEqual(sweet.missing,['progress-product:mexicano']);
});
test('unknown profile is not neutral; intentional heuristic zero remains known',()=>{
  const result=run([entry('not-in-registry',50),entry('ketchup',50)]);assert.equal(result.sensory.heat.score,0);assert.equal(result.sensory.heat.coverage.known,.5);assert.equal(result.profiles.find((p)=>p.key.endsWith('not-in-registry'))!.version,null);assert.equal(result.sensory.heat.contributions.find((p)=>p.key.endsWith('not-in-registry'))!.score,null);
});
test('all unknown sensory inputs return null scores and full possible ranges',()=>{
  const result=run([entry('unknown')]);for(const dimension of sensoryDimensions){assert.equal(result.sensory[dimension].score,null);assert.deepEqual(result.sensory[dimension].interval,[0,10]);}assert.equal(result.status,'insufficient');
});
test('invalid quantities, identities, duplicates and mixture limits are rejected',()=>{
  for(const grams of [0,-1,NaN,Infinity,.001,5000.01])assert.throws(()=>run([entry('mayonnaise',grams)]));
  assert.throws(()=>run([entry('$where')]));assert.throws(()=>run([entry('mayonnaise'),entry('mayonnaise')]));assert.throws(()=>run([entry('mayonnaise',5000),entry('mustard',5000),entry('ketchup',.01)]));
});
test('every supported profile and concentrated spice result stays bounded',()=>{
  assert.equal(defaultProfiles.length,22);for(const p of defaultProfiles){assert.equal(ingredientProfileSchema.safeParse(p).success,true);const result=run([entry(p.ingredientId,50,p.sourceType)]);for(const value of Object.values(result.sensory)){if(value.score!==null)assert.ok(value.score>=0&&value.score<=10);if(value.interval)assert.ok(value.interval[0]>=0&&value.interval[1]<=10);}}
});
test('concentrated spice factors are bounded, documented and affect effective weight, not coverage',()=>{
  const result=run([entry('mayonnaise',99),entry('proposed-chili-flakes',1,'supporting-ingredient')]);assert.equal(result.sensory.heat.score,.265);assert.equal(result.sensory.heat.coverage.heuristic,1);assert.equal(result.sensory.heat.contributions.find((c)=>c.key.includes('chili-flakes'))!.factor,3);
  const changed=profile('mayonnaise');changed.concentration.factors.heat=5;assert.throws(()=>run([entry('mayonnaise')],[changed]));
});
test('coverage separates verified label, experimental, heuristic and unknown actual mass',()=>{
  const a=profile('mayonnaise'),b=profile('mustard'),c=profile('barbecue');
  a.sensory.sweetness.provenance={...a.sensory.sweetness.provenance,sourceType:'verified-label',verification:'verified',reference:'synthetic-test-only-label'};
  b.sensory.sweetness.provenance={...b.sensory.sweetness.provenance,sourceType:'experimental',verification:'documented',reference:'synthetic-test-only-experiment'};
  const result=run([entry('mayonnaise',20),entry('mustard',30),entry('barbecue',40),entry('unknown',10)],[a,b,c]);
  assert.deepEqual(result.sensory.sweetness.coverage,{known:.9,verifiedLabel:.2,experimental:.3,heuristic:.4,unknown:.1});assert.deepEqual(result.sensory.sweetness.contributions.find((v)=>v.key.endsWith('mayonnaise'))!.provenance,a.sensory.sweetness.provenance);
});
test('profile provenance guards prevent unknown as zero or unverified labels as verified data',()=>{
  const a=profile('mayonnaise');a.sensory.sweetness.provenance.sourceType='unknown';assert.equal(ingredientProfileSchema.safeParse(a).success,false);
  const b=profile('mayonnaise');b.sensory.sweetness.provenance.sourceType='verified-label';assert.equal(ingredientProfileSchema.safeParse(b).success,false);
});
test('estimated color is exactly the existing bowl color for single, multi and dry mixtures',()=>{
  const ingredients=labIngredients(seedProducts),colors=new Map(ingredients.map((i)=>[i.key,i.illustrativeColor]));
  for(const entries of [[entry('mayonnaise')],[entry('mustard',20),entry('hot-chili',30),entry('mayonnaise',50)],[entry('proposed-paprika',1,'supporting-ingredient')]])assert.deepEqual(run(entries).color.color,estimateVisualColor(entries,colors).color);
});
test('texture uses existing visual presets conservatively and unknown flow stays unknown',()=>{
  assert.equal(run([entry('mayonnaise')]).texture.description,'thick-looking');assert.equal(run([entry('proposed-paprika',2,'supporting-ingredient')]).texture.description,'dry-blend');assert.equal(run([entry('unknown')]).texture.description,'unknown');
});
test('exact cost per gram and ingredient cost use rational decimal arithmetic',()=>{
  const result=analyzeMixture({entries:[entry('mayonnaise')],prices:[price('mayonnaise')]});assert.deepEqual(result.cost.total,{currency:'USD',amount:'0.50'});assert.deepEqual(result.cost.items[0]!.costPerGram,{numerator:'1',denominator:'100'});assert.equal(result.cost.items[0]!.provenance.sourceType,'user-entered');
});
test('cost total rounds once from exact unrounded ingredient costs',()=>{
  const result=analyzeMixture({entries:[entry('mayonnaise',1),entry('mustard',1)],prices:[price('mayonnaise','.01'.replace(/^\./,'0.'),'USD',3),price('mustard','0.01','USD',3)]});assert.equal(result.cost.items[0]!.amount,'0.00');assert.equal(result.cost.total!.amount,'0.01');
});
test('missing prices produce known subtotal, never a complete total or a zero price',()=>{
  const result=analyzeMixture({entries:[entry('mayonnaise'),entry('mustard')],prices:[price('mayonnaise')]});assert.equal(result.cost.status,'partial');assert.equal(result.cost.total,null);assert.equal(result.cost.coverage,.5);assert.equal(result.cost.subtotals[0]!.amount,'0.50');assert.deepEqual(result.cost.missing,['progress-product:mustard']);assert.equal(run([entry('mayonnaise')]).cost.status,'unavailable');
});
test('mixed currencies never sum; real zero price is permitted',()=>{
  const result=analyzeMixture({entries:[entry('mayonnaise'),entry('mustard')],prices:[price('mayonnaise','3.80','USD'),price('mustard','0','TRY')]});assert.equal(result.cost.status,'mixed-currencies');assert.equal(result.cost.total,null);assert.deepEqual(result.cost.subtotals,[{currency:'TRY',amount:'0.00'},{currency:'USD',amount:'0.50'}]);
});
test('currency rounding supports zero/three digits and rejects invalid price/currency/weight inputs',()=>{
  assert.equal(currencyDigits('JPY'),0);assert.equal(currencyDigits('KWD'),3);assert.equal(analyzeMixture({entries:[entry('mayonnaise')],prices:[price('mayonnaise','3.8','KWD')]}).cost.total!.amount,'0.500');
  for(const p of [{...price('mayonnaise'),packagePrice:'-1'},{...price('mayonnaise'),currency:'ZZZ'},{...price('mayonnaise'),packageGrams:0},{...price('mayonnaise'),packagePrice:3.8}])assert.equal(analysisRequestSchema.safeParse({entries:[entry('mayonnaise')],prices:[p]}).success,false);
  assert.throws(()=>analyzeCost([entry('mayonnaise')],[userPriceRecord(price('mayonnaise')),userPriceRecord(price('mayonnaise'))]));
});
test('missing allergen data stays unknown and product names never infer declarations',()=>{
  const result=run([entry('mayonnaise'),entry('mustard')]);assert.deepEqual(result.allergens.contains,[]);assert.deepEqual(result.allergens.mayContain,[]);assert.equal(result.allergens.unknown.length,2);assert.equal(result.allergens.coverage,0);assert.ok(result.limitations.includes('allergens-incomplete'));
});
test('ingredient-list mustard evidence is separate from formal declarations and preserves Amba conflict',()=>{
  const result=run([entry('mustard'),entry('thousand-island'),entry('mayonnaise'),entry('amba')]);
  assert.deepEqual(result.allergens.contains,[]);
  assert.deepEqual(result.allergens.mayContain,[]);
  assert.equal(result.allergens.unknown.length,4);
  assert.deepEqual(result.allergens.ingredientEvidence.map((item)=>[item.key,item.status]),[
    ['progress-product:amba','conflicting_label'],
    ['progress-product:mayonnaise','label_transcribed'],
    ['progress-product:mustard','label_transcribed'],
    ['progress-product:thousand-island','label_transcribed']
  ]);
  assert.match(result.allergens.ingredientEvidence[0]!.reference,/precautionary warning/);
});
test('provided Product API data is authoritative for ingredient-list allergen evidence',()=>{
  const products=seedProducts.map(({id,ingredientLabels,nutritionData})=>({id,ingredientLabels:id==='mustard'?unknownIngredientLabelData:ingredientLabels,nutritionData}));
  const result=analyzeMixture({entries:[entry('mustard')]},{products});
  assert.deepEqual(result.allergens.ingredientEvidence,[]);
  assert.deepEqual(result.allergens.contains,[]);
  assert.ok(result.allergens.unknown.includes('progress-product:mustard'));
});
test('only verified manufacturer declarations aggregate contains/may-contain with their sources preserved',()=>{
  const a=profile('mayonnaise'),b=profile('mustard');const provenance={...a.sensory.sweetness.provenance,sourceType:'verified-label' as const,verification:'verified' as const,reference:'synthetic-test-only-label'};
  a.allergens={value:{contains:['egg'],mayContain:['sesame'],labelVersion:'test-v1',formulation:'synthetic only'},provenance};
  b.allergens={value:{contains:['mustard'],mayContain:['sesame','egg'],labelVersion:'test-v2',formulation:'synthetic only'},provenance};
  const result=run([entry('mayonnaise'),entry('mustard')],[a,b]);assert.deepEqual(result.allergens.contains,['egg','mustard']);assert.deepEqual(result.allergens.mayContain,['egg','sesame']);assert.equal(result.allergens.coverage,1);assert.equal(result.allergens.declarations[0]!.provenance.reference,'synthetic-test-only-label');
  a.allergens.provenance={...provenance,sourceType:'heuristic',verification:'uncalibrated'};assert.equal(run([entry('mayonnaise')],[a]).allergens.coverage,0);
});
test('analysis never mutates composition or profiles and does not depend on presentation metadata',()=>{
  const entries=[entry('mayonnaise'),entry('hot-chili')],before=structuredClone(entries),profiles=structuredClone(defaultProfiles);run(entries);assert.deepEqual(entries,before);assert.deepEqual(defaultProfiles,profiles);
});
test('future experiment comparison matches exact quantities and profile versions without changing predictions',()=>{
  const entries=[entry('mayonnaise'),entry('mustard')];
  const evidence={experimentId:'synthetic-test-only',entries,profileVersions:Object.fromEntries(entries.map((e)=>[`${e.sourceType}:${e.ingredientId}`,defaultProfiles[0]!.version])),protocol:['Synthetic unit fixture only'],methodology:'Synthetic comparison fixture; not a real experiment',evaluatorCount:0,performedAt:'2026-12-08T00:00:00.000Z',sensory:profile('mayonnaise').sensory,media:[],notes:null};
  const baseline=run(entries),result=analyzeMixture({entries},{evidence:[evidence]});assert.deepEqual(result.sensory,baseline.sensory);assert.deepEqual(result.evidence,[{experimentId:'synthetic-test-only',exactComposition:true,profileVersionsMatch:true}]);
  assert.deepEqual(analyzeMixture({entries:[entry('mayonnaise',51),entry('mustard')]},{evidence:[evidence]}).evidence,[]);
  assert.equal(analyzeMixture({entries},{evidence:[{...evidence,profileVersions:{}}]}).evidence[0]!.profileVersionsMatch,false);
});
