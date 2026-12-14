import { compositionFingerprint, gramsToUnits, ingredientKey, totalWeight, totalWeightUnits, type MixtureEntry } from '../mixture.js';
import type { ProductAnalysisData } from '../contracts.js';
import { productAnalysisDataMap } from '../productData.js';
import { estimateVisualColor } from '../visualColor.js';
import { analyzeCost, userPriceRecord } from './costEngine.js';
import { defaultProfiles } from './profiles.js';
import { unknownSource } from './provenance.js';
import { analysisRequestSchema, analysisResultSchema, experimentEvidenceSchema, ingredientProfileSchema, MODEL_VERSION, PROFILE_VERSION, sensoryDimensions,
  type AnalysisResult, type DimensionResult, type ExperimentEvidence, type IngredientProfile, type PriceRecord, type SensoryDimension } from './types.js';

export const ENGINE_CONFIG = { intensityThresholds: [2,4,6,8], heatThresholds: [2,5,8], minimumCategoryCoverage: .8, dominantMinimum: 2, dominantWindow: 2, potencyBounds: [1,4] as [number,number] } as const;
const unknown = unknownSource(PROFILE_VERSION);
const compare = (a:string,b:string) => a<b?-1:a>b?1:0;
const rounded = (value:number) => Math.round(value*1000)/1000;
const categories = ['very-low','low','moderate','high','very-high'] as const;
function dimension(entries:readonly MixtureEntry[],profiles:ReadonlyMap<string,IngredientProfile>,name:SensoryDimension|'chiliHeat'):DimensionResult {
  let known=0,verifiedLabel=0,experimental=0,heuristic=0,effectiveKnown=0,effectiveTotal=0,sum=0,low=0,high=0;
  const missing:string[]=[], contributions:DimensionResult['contributions']=[];
  for(const entry of entries) {
    const key=ingredientKey(entry), profile=profiles.get(key), field=name==='chiliHeat'?profile?.chiliHeat:profile?.sensory[name];
    const units=gramsToUnits(entry.grams), factor=profile?.concentration.factors[name==='chiliHeat'?'heat':name]??1;
    const weight=units*factor;effectiveTotal+=weight;
    contributions.push({key,grams:entry.grams,score:field?.value??null,factor,provenance:field?.provenance??unknown,uncertainty:field?.uncertainty??null});
    if(field?.value===null||!field){missing.push(key);high+=weight*10;continue;}
    known+=units;effectiveKnown+=weight;sum+=weight*field.value;
    low+=weight*(field.uncertainty?.[0]??field.value);high+=weight*(field.uncertainty?.[1]??field.value);
    if(field.provenance.sourceType==='verified-label')verifiedLabel+=units;
    else if(field.provenance.sourceType==='experimental')experimental+=units;
    else heuristic+=units;
  }
  const total=totalWeightUnits(entries),coverage={known:total?known/total:0,verifiedLabel:total?verifiedLabel/total:0,experimental:total?experimental/total:0,heuristic:total?heuristic/total:0,unknown:total?(total-known)/total:0};
  const score=effectiveKnown?rounded(sum/effectiveKnown):null;
  const status:DimensionResult['status']=!known?'insufficient':known<total?'partially-supported':heuristic?'provisional':experimental?'experimental':'supported';
  return {score,interval:effectiveTotal?[rounded(low/effectiveTotal),rounded(high/effectiveTotal)]:null,
    category:score!==null&&coverage.known>=ENGINE_CONFIG.minimumCategoryCoverage?categories[ENGINE_CONFIG.intensityThresholds.filter((threshold)=>score>=threshold).length]!:null,
    status,coverage,missing,contributions};
}
function texture(entries:readonly MixtureEntry[],profiles:ReadonlyMap<string,IngredientProfile>):AnalysisResult['texture'] {
  const weights={thick:0,medium:0,light:0,dry:0};const provenance:AnalysisResult['texture']['provenance']=[];let known=0;
  for(const entry of entries){const field=profiles.get(ingredientKey(entry))?.visualFlow;if(field?.value){const units=gramsToUnits(entry.grams);known+=units;weights[field.value]+=units;provenance.push(field.provenance);}}
  const total=totalWeightUnits(entries),coverage=total?known/total:0;
  // Conservative visual descriptor only: require all mass and a clear 60% flow majority.
  const description:AnalysisResult['texture']['description']=!total||coverage<1?'unknown':weights.dry===total?'dry-blend':weights.dry/total>=.4?'granular':weights.thick/total>=.6?'thick-looking':weights.light/total>=.6?'light-looking':weights.medium/total>=.6?'smooth-looking':'unknown';
  return {description,coverage,provenance,kind:'illustrative'};
}
function allergens(entries:readonly MixtureEntry[],profiles:ReadonlyMap<string,IngredientProfile>,products:ReadonlyMap<string,ProductAnalysisData>):AnalysisResult['allergens'] {
  const contains=new Set<string>(),mayContain=new Set<string>(),unknown:string[]=[],declarations:AnalysisResult['allergens']['declarations']=[];let known=0;
  const ingredientEvidence:AnalysisResult['allergens']['ingredientEvidence']=[];
  for(const entry of entries){const key=ingredientKey(entry),field=profiles.get(key)?.allergens;
    if(entry.sourceType==='progress-product') {
      for(const evidence of products.get(entry.ingredientId)?.ingredientLabels.allergenEvidence??[]) {
        ingredientEvidence.push({allergen:evidence.allergen,key,status:evidence.status,reference:evidence.reference});
      }
    }
    if(!field?.value||field.provenance.sourceType!=='verified-label'||field.provenance.verification!=='verified'){unknown.push(key);continue;}
    known+=gramsToUnits(entry.grams);field.value.contains.forEach((value)=>contains.add(value));field.value.mayContain.forEach((value)=>mayContain.add(value));declarations.push({key,declaration:field.value,provenance:field.provenance});
  }
  const total=totalWeightUnits(entries);return {contains:[...contains].sort(compare),mayContain:[...mayContain].sort(compare),unknown,coverage:total?known/total:0,declarations,ingredientEvidence:ingredientEvidence.sort((a,b)=>compare(a.key,b.key))};
}
/** Pure, clock-free analysis. Trusted versioned profiles are supplied separately from untrusted requests. */
export function analyzeMixture(input:unknown, options:{profiles?:readonly IngredientProfile[];prices?:readonly PriceRecord[];evidence?:readonly ExperimentEvidence[];products?:readonly ProductAnalysisData[]}={}):AnalysisResult {
  const request=analysisRequestSchema.parse(input), entries=[...request.entries].sort((a,b)=>compare(ingredientKey(a),ingredientKey(b)));
  const profiles=new Map<string,IngredientProfile>();
  for(const value of options.profiles??defaultProfiles){const profile=ingredientProfileSchema.parse(value),key=ingredientKey(profile);if(profiles.has(key))throw new Error('Duplicate profile identity');profiles.set(key,profile);}
  const products=productAnalysisDataMap(options.products);
  const sensory=Object.fromEntries(sensoryDimensions.map((name)=>[name,dimension(entries,profiles,name)])) as Record<SensoryDimension,DimensionResult>;
  const ranked=sensoryDimensions.filter((name)=>sensory[name].score!==null&&sensory[name].coverage.known>=ENGINE_CONFIG.minimumCategoryCoverage).sort((a,b)=>sensory[b].score!-sensory[a].score!||sensoryDimensions.indexOf(a)-sensoryDimensions.indexOf(b));
  const highest=ranked[0]?sensory[ranked[0]].score!:0;
  const dominantNotes=ranked.filter((name)=>sensory[name].score!>=ENGINE_CONFIG.dominantMinimum&&highest-sensory[name].score!<=ENGINE_CONFIG.dominantWindow).slice(0,2);
  const intensitySum=ranked.reduce((sum,name)=>sum+sensory[name].score!,0);
  const distribution=intensitySum?ranked.map((name)=>({dimension:name,share:sensory[name].score!/intensitySum})):[];
  const chili=dimension(entries,profiles,'chiliHeat');
  const characters=[...new Set(entries.flatMap((entry)=>{const profile=profiles.get(ingredientKey(entry));return profile?.pungencyCharacter.value&&profile.sensory.heat.value!==null&&profile.sensory.heat.value>0?[profile.pungencyCharacter.value]:[];}))].sort(compare);
  const heat:AnalysisResult['heat']={category:chili.score!==null&&chili.coverage.known>=ENGINE_CONFIG.minimumCategoryCoverage?(['mild','medium','hot','very-hot'] as const)[ENGINE_CONFIG.heatThresholds.filter((threshold)=>chili.score!>=threshold).length]!:null,chili,characters,limited:chili.coverage.known<1};
  const colors=new Map([...profiles].flatMap(([key,profile])=>profile.visualColor.value?[[key,profile.visualColor.value] as const]:[]));
  const color={...estimateVisualColor(entries,colors),provenance:entries.flatMap((entry)=>{const field=profiles.get(ingredientKey(entry))?.visualColor;return field?.value?[field.provenance]:[];}),kind:'artistic' as const};
  const cost=analyzeCost(entries,options.prices??request.prices.map(userPriceRecord)),allergenResult=allergens(entries,profiles,products);
  const statuses=Object.values(sensory).map((value)=>value.status);
  const fields=Object.values(sensory),onlyHeuristics=fields.some((value)=>value.coverage.heuristic>0)&&fields.every((value)=>value.coverage.verifiedLabel===0&&value.coverage.experimental===0);
  const status:AnalysisResult['status']=!entries.length?'empty':statuses.every((value)=>value==='insufficient')?'insufficient':onlyHeuristics?'provisional':statuses.some((value)=>value==='partially-supported'||value==='insufficient')?'partially-supported':statuses.some((value)=>value==='provisional')?'provisional':statuses.some((value)=>value==='experimental')?'experimental':'supported';
  const evidence=(options.evidence??[]).map((record)=>experimentEvidenceSchema.parse(record)).filter((record)=>entries.length>0&&compositionFingerprint(record.entries)===compositionFingerprint(entries)).map((record)=>({experimentId:record.experimentId,exactComposition:true as const,profileVersionsMatch:entries.every((entry)=>record.profileVersions[ingredientKey(entry)]===profiles.get(ingredientKey(entry))?.version)})).sort((a,b)=>compare(a.experimentId,b.experimentId));
  const limitations:AnalysisResult['limitations']=['artistic-color','illustrative-texture','not-allergy-safety','no-chemistry'];
  if(Object.values(sensory).some((value)=>value.coverage.heuristic>0))limitations.push('uncalibrated');
  if(Object.values(sensory).some((value)=>value.missing.length>0))limitations.push('missing-sensory');
  if(cost.missing.length)limitations.push('missing-prices');if(cost.status==='mixed-currencies')limitations.push('mixed-currencies');if(allergenResult.unknown.length)limitations.push('allergens-incomplete');if(evidence.length)limitations.push('evidence-not-calibration');
  return analysisResultSchema.parse({modelVersion:MODEL_VERSION,profileVersion:PROFILE_VERSION,totalGrams:totalWeight(entries),entries,profiles:entries.map((entry)=>({key:ingredientKey(entry),version:profiles.get(ingredientKey(entry))?.version??null})),sensory,dominantNotes,distribution,heat,color,texture:texture(entries,profiles),cost,allergens:allergenResult,evidence,status,
    methodology:{id:'weighted-known-v1',intensityThresholds:[...ENGINE_CONFIG.intensityThresholds],heatThresholds:[...ENGINE_CONFIG.heatThresholds],potencyBounds:ENGINE_CONFIG.potencyBounds},limitations});
}
