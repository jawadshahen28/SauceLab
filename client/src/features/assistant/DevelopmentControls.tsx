import { useTranslation } from 'react-i18next';
import { currencies, developmentGoals, type DevelopmentIntent } from '@saucelab/shared';
import { useMixture } from '../lab/mixtureContext';
import { useIngredientName } from '../lab/ingredientName';
export function DevelopmentControls({enabled,onEnable,value,onChange}:{enabled:boolean;onEnable:(v:boolean)=>void;value:DevelopmentIntent;onChange:(v:DevelopmentIntent)=>void}){
 const {t}=useTranslation(),context=useMixture(),name=useIngredientName();
 return <details className="assistant-planning" open={enabled}><summary>{t('lab.actions.optimize')}</summary><label><input type="checkbox" checked={enabled} onChange={e=>onEnable(e.target.checked)}/>{t('development.constraints')}</label><div className="assistant-planning-fields">
 <label>{t('development.operation')}<select value={value.operation} onChange={e=>onChange({...value,operation:e.target.value as DevelopmentIntent['operation'],targetGrams:e.target.value==='additive'?context.history.present.entries.reduce((s,e)=>s+e.grams,0)+30:100})}>{(['new-batch','additive'] as const).map(k=><option key={k} value={k}>{t(`development.${k}`)}</option>)}</select></label>
 <label>{t('development.goal')}<select value={value.goal} onChange={e=>onChange({...value,goal:e.target.value as DevelopmentIntent['goal'],maxDeviation:e.target.value==='similarCost'?(value.maxDeviation??1):value.maxDeviation})}>{developmentGoals.map(k=><option key={k} value={k}>{t(`development.goals.${k}`)}</option>)}</select></label>
 {(['targetGrams','servingGrams','maxDeviation','maxCost','maxServingCost'] as const).map(k=><label key={k}>{t(`development.${k}`)}<input dir="ltr" inputMode="decimal" value={value[k]??''} onChange={e=>onChange({...value,[k]:e.target.value===''?null:k==='maxCost'||k==='maxServingCost'?e.target.value:Number(e.target.value)})}/></label>)}
 <label>{t('analysis.currency')}<select value={value.currency} onChange={e=>onChange({...value,currency:e.target.value as DevelopmentIntent['currency']})}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>
 {(['preserve','exclude'] as const).map(k=><label key={k}>{t(`development.${k}`)}<select multiple value={value[k]} onChange={e=>onChange({...value,[k]:Array.from(e.target.selectedOptions,o=>o.value)})}>{context.ingredients.map(i=><option key={i.key} value={i.key}>{name(i)}</option>)}</select></label>)}
 {(['food','preferences'] as const).map(k=><label key={k}>{t(`development.${k}`)}<input value={value[k]} maxLength={k==='food'?200:500} onChange={e=>onChange({...value,[k]:e.target.value})}/></label>)}
 </div><p>{t('development.constraintNote')}</p></details>;
}
