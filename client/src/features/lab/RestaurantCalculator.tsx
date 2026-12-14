import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { restaurantCalculation, normalizeQuantityInput, type ProductionInput, type MixtureEntry } from '@saucelab/shared';
import { useMixture } from './mixtureContext';
import { useLabAnalysis } from './analysisContext';
import { useIngredientName } from './ingredientName';

export function RestaurantCalculator({initial,entries}:{initial?:ProductionInput;entries?:MixtureEntry[]}){
 const {t,i18n}=useTranslation(),context=useMixture(),analysis=useLabAnalysis(),name=useIngredientName();
 const [fields,setFields]=useState({batchGrams:String(initial?.batchGrams??10000),servingGrams:String(initial?.servingGrams??30),servings:String(initial?.servings??300),dailyOrders:String(initial?.dailyOrders??300),days:String(initial?.days??30)});
 let result:ReturnType<typeof restaurantCalculation>|null=null;
 try{if(Object.values(fields).some(v=>!v.trim()))throw Error('Missing production input');result=restaurantCalculation(entries??context.history.present.entries,analysis.prices,Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Number(normalizeQuantityInput(v))])) as Parameters<typeof restaurantCalculation>[2]);}catch{/* Invalid/empty inputs remain visibly unavailable. */}
 const number=(n:number)=>new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2}).format(n);
 const money=(s:string|null)=>s===null?t('analysis.unknown'):new Intl.NumberFormat(i18n.resolvedLanguage,{style:'currency',currency:result!.currency!}).format(Number(s));
 return <section className="lab-restaurant-cost"><h3>{t('development.restaurant')}</h3><div className="pricing-fields">{(Object.keys(fields) as (keyof typeof fields)[]).map(key=><label key={key}>{t(`development.${key}`)}<input inputMode="decimal" dir="ltr" value={fields[key]} maxLength={14} onChange={e=>setFields({...fields,[key]:e.target.value})}/></label>)}</div>
 {!result?<p role="status">{t('development.invalidProduction')}</p>:<><dl>{(['costPerGram','per100','perKg','recipe','perServing','batch','daily','monthly'] as const).map(key=><div key={key}><dt>{t(`development.${key}`)}</dt><dd>{money(result[key])}</dd></div>)}<div><dt>{t('development.required')}</dt><dd>{number(result.requiredGrams)} {t('lab.gramSymbol')}</dd></div><div><dt>{t('development.completeServings')}</dt><dd>{number(result.completeServings)}</dd></div></dl><h4>{t('development.productionQuantities')}</h4><ul>{result.quantities.map(entry=>{const ingredient=context.ingredients.find(i=>i.key===`${entry.sourceType}:${entry.ingredientId}`);return <li key={`${entry.sourceType}:${entry.ingredientId}`}>{ingredient?name(ingredient):entry.ingredientId}<bdi>{number(entry.grams)} {t('lab.gramSymbol')}</bdi></li>;})}</ul></>}
 <p className="analysis-note">{t('development.productionNote')}</p></section>;
}
