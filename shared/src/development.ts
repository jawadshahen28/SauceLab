import { z } from 'zod';
import { entriesSchema, priceInputSchema, sensoryDimensions, currencySchema, packagePriceSchema } from './analysis/types.js';
import { analyzeCost, userPriceRecord, currencyDigits } from './analysis/costEngine.js';
import { analyzeMixture } from './analysis/flavorEngine.js';
import { analyzeNutrition } from './analysis/nutritionEngine.js';
import { ingredientKey, totalWeightUnits, addIngredient, createDraft, type MixtureEntry } from './mixture.js';
import type { Product } from './contracts.js';

export const developmentGoals = ['reduceCost','creamier','reduceHeat','increaseHeat','reduceSweetness','reduceSourness','reduceSodium','balance','food','similarCost'] as const;
const mass = z.number().finite().min(.01).max(1_000_000_000).refine(n=>Math.abs(n*100-Math.round(n*100))<1e-5);
export const developmentSchema = z.object({ operation:z.enum(['new-batch','additive']), goal:z.enum(developmentGoals), targetGrams:mass.max(10000), servingGrams:mass, maxCost:packagePriceSchema.nullable(), maxServingCost:packagePriceSchema.nullable(), currency:currencySchema, preserve:z.array(z.string().max(100)).max(40), exclude:z.array(z.string().max(100)).max(40), maxDeviation:z.number().min(0).max(10).nullable(), food:z.string().trim().max(200), preferences:z.string().trim().max(500) }).strict();
export type DevelopmentIntent=z.infer<typeof developmentSchema>;
export const productionSchema=z.object({batchGrams:mass,servingGrams:mass,servings:z.number().int().min(1).max(1_000_000),dailyOrders:z.number().int().min(0).max(1_000_000),days:z.number().int().min(1).max(31)}).strict();
export type ProductionInput=z.infer<typeof productionSchema>;

/** Largest remainder at centigram precision. Production limits are independent of the bowl. */
export function scaleRecipe(input:readonly MixtureEntry[],target:number) {
 const entries=entriesSchema.min(1).parse(input);mass.parse(target);const units=BigInt(Math.round(target*100)),total=BigInt(totalWeightUnits(entries));
 const rows=entries.map(e=>{const n=BigInt(Math.round(e.grams*100))*units;return {e,units:n/total,remainder:n%total};});
 let remaining=units-rows.reduce((s,r)=>s+r.units,0n);
 const ranked=[...rows].sort((a,b)=>a.remainder===b.remainder?ingredientKey(a.e).localeCompare(ingredientKey(b.e)):a.remainder>b.remainder?-1:1);
 for(const row of ranked){if(!remaining)break;row.units++;remaining--;}
 return rows.map(r=>({...r.e,grams:Number(r.units)/100}));
}
type Fraction={n:bigint;d:bigint};
const add=(a:Fraction,b:Fraction):Fraction=>({n:a.n*b.d+b.n*a.d,d:a.d*b.d});
function format(a:Fraction,currency:string){const negative=a.n<0n,n=negative?-a.n:a.n,f=10n**BigInt(currencyDigits(currency)),v=(n*f*2n+a.d)/(2n*a.d);return `${negative&&v?'-':''}${v/f}${f>1n?'.'+(v%f).toString().padStart(currencyDigits(currency),'0'):''}`;}
function exactRate(entries:readonly MixtureEntry[],prices:readonly z.infer<typeof priceInputSchema>[]){
 const cost=analyzeCost(entries,prices.map(userPriceRecord));if(!cost.total)return {cost,rate:null};
 const sum=cost.items.reduce((s,i)=>add(s,{n:BigInt(i.costPerGram.numerator)*BigInt(Math.round(i.grams*100)),d:BigInt(i.costPerGram.denominator)*100n}),{n:0n,d:1n});
 return {cost,rate:{n:sum.n*100n,d:sum.d*BigInt(totalWeightUnits(entries))}};
}
export function restaurantCalculation(entries:readonly MixtureEntry[],prices:readonly z.infer<typeof priceInputSchema>[],input:ProductionInput){
 const settings=productionSchema.parse(input);entriesSchema.min(1).parse(entries);const {cost,rate}=exactRate(entries,prices),currency=cost.total?.currency??null;
 const at=(grams:number)=>rate&&currency?format({n:rate.n*BigInt(Math.round(grams*100)),d:rate.d*100n},currency):null;
 const requiredGrams=settings.servingGrams*settings.servings;if(requiredGrams>1_000_000_000)throw Error('Production limit');
 const dailyGrams=settings.servingGrams*settings.dailyOrders;if(dailyGrams*settings.days>1_000_000_000)throw Error('Production limit');
 return {currency,status:cost.status,missing:cost.missing,costPerGram:at(1),per100:at(100),perKg:at(1000),recipe:cost.total?.amount??null,perServing:at(settings.servingGrams),batch:at(settings.batchGrams),daily:at(dailyGrams),monthly:at(dailyGrams*settings.days),requiredGrams,completeServings:Math.floor(Math.round(settings.batchGrams*100)/Math.round(settings.servingGrams*100)),quantities:scaleRecipe(entries,settings.batchGrams),servingQuantities:scaleRecipe(entries,requiredGrams)};
}
export function commercialComparison(before:readonly MixtureEntry[],after:readonly MixtureEntry[],prices:readonly z.infer<typeof priceInputSchema>[],settings:ProductionInput){
 const a=restaurantCalculation(before,prices,settings),b=restaurantCalculation(after,prices,settings),ar=exactRate(before,prices).rate,br=exactRate(after,prices).rate;
 if(!ar||!br||!a.currency||a.currency!==b.currency)return {before:a,after:b,savings:null};
 const delta={n:ar.n*br.d-br.n*ar.d,d:ar.d*br.d};
 const at=(grams:number)=>format({n:delta.n*BigInt(Math.round(grams*100)),d:delta.d*100n},a.currency!);
 const percent=ar.n?Number(delta.n*ar.d*10000n/(delta.d*ar.n))/100:null;
 return {before:a,after:b,savings:{currency:a.currency,per100:at(100),perServing:at(settings.servingGrams),percentage:percent,daily:at(settings.servingGrams*settings.dailyOrders),monthly:at(settings.servingGrams*settings.dailyOrders*settings.days)}};
}
export function resultingRecipe(base:readonly MixtureEntry[],additions:readonly MixtureEntry[]){let draft=createDraft();for(const e of [...base,...additions])draft=addIngredient(draft,e);return draft.entries;}
export function evaluateCandidate(before:readonly MixtureEntry[],after:readonly MixtureEntry[],prices:readonly z.infer<typeof priceInputSchema>[],products:readonly Pick<Product,'id'|'ingredientLabels'|'nutritionData'>[],intent?:DevelopmentIntent){
 entriesSchema.min(1).parse(after);const data=products.map(({id,ingredientLabels,nutritionData})=>({id,ingredientLabels,nutritionData}));
 const a=analyzeMixture({entries:before,prices:prices.filter(p=>before.some(e=>ingredientKey(e)===ingredientKey(p)))},{products:data}),b=analyzeMixture({entries:after,prices:prices.filter(p=>after.some(e=>ingredientKey(e)===ingredientKey(p)))},{products:data});
 const dimensions=sensoryDimensions.map(d=>({dimension:d,before:a.sensory[d].score,after:b.sensory[d].score,complete:a.sensory[d].coverage.known===1&&b.sensory[d].coverage.known===1}));
 const known=dimensions.filter(d=>d.before!==null&&d.after!==null&&d.complete),deviation=known.length===6?known.reduce((s,d)=>s+Math.abs(d.after!-d.before!),0)/6:null;
 const settings={batchGrams:1000,servingGrams:intent?.servingGrams??30,servings:300,dailyOrders:300,days:30};
 const comparison=before.length?commercialComparison(before,after,prices,settings):null,issues:string[]=[];
 if(intent){if(Math.round(b.totalGrams*100)!==Math.round(intent.targetGrams*100))issues.push('target');for(const key of intent.preserve)if(!after.some(e=>ingredientKey(e)===key))issues.push('preserve');for(const key of intent.exclude)if(after.some(e=>ingredientKey(e)===key))issues.push('exclude');if(intent.maxDeviation!==null&&(deviation===null||deviation>intent.maxDeviation))issues.push('similarity');
 const cost=restaurantCalculation(after,prices,settings);if(intent.maxCost!==null&&(!cost.currency||cost.currency!==intent.currency||cost.recipe===null||Number(cost.recipe)>Number(intent.maxCost)))issues.push('budget');if(intent.maxServingCost!==null&&(!cost.currency||cost.currency!==intent.currency||cost.perServing===null||Number(cost.perServing)>Number(intent.maxServingCost)))issues.push('servingBudget');
 if(['reduceCost','similarCost'].includes(intent.goal)&&(!comparison?.savings||Number(comparison.savings.per100)<=0))issues.push('savings');
 if(intent.goal==='similarCost'&&(deviation===null||deviation>(intent.maxDeviation??1)))issues.push('similarity');
 const changes:Partial<Record<DevelopmentIntent['goal'],[typeof sensoryDimensions[number],number]>>={creamier:['creaminess',1],reduceHeat:['heat',-1],increaseHeat:['heat',1],reduceSweetness:['sweetness',-1],reduceSourness:['sourness',-1]};
 const change=changes[intent.goal];if(change){const metric=dimensions.find(d=>d.dimension===change[0])!;if(!metric.complete||metric.before===null||metric.after===null||(metric.after-metric.before)*change[1]<=0)issues.push('goal');}
 if(intent.goal==='reduceSodium'){const na=analyzeNutrition({entries:before,mode:'label-only',servingGrams:30,batchGrams:1000},data).nutrients.find(n=>n.nutrient==='sodiumMg')!,nb=analyzeNutrition({entries:after,mode:'label-only',servingGrams:30,batchGrams:1000},data).nutrients.find(n=>n.nutrient==='sodiumMg')!;if(na.status!=='complete-label-data'||nb.status!=='complete-label-data'||na.includedSubtotal.recipe===null||nb.includedSubtotal.recipe===null||na.includedSubtotal.recipe/a.totalGrams<=nb.includedSubtotal.recipe/b.totalGrams)issues.push('sodium');}}
 return {before:a,after:b,nutritionBefore:analyzeNutrition({entries:before,mode:'label-only',servingGrams:settings.servingGrams,batchGrams:1000},data),nutritionAfter:analyzeNutrition({entries:after,mode:'label-only',servingGrams:settings.servingGrams,batchGrams:1000},data),dimensions,deviation,estimatedSimilarity:deviation===null?null:100-deviation*10,comparison,issues:[...new Set(issues)]};
}
