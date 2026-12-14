import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pencil, Redo2, RotateCcw, Trash2, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ingredientKey, ingredientPercentages, totalWeight, updateIngredient, type MixtureEntry } from '@saucelab/shared';
import { useMixture } from './mixtureContext';
import { IngredientVisual } from './IngredientVisual';
import { useIngredientName } from './ingredientName';
import { QuantityControls } from './QuantityControls';
import type { LabIngredient } from './ingredients';

function MixtureRow({entry,ingredient,percent,locked,added}:{entry:MixtureEntry;ingredient:LabIngredient;percent:number;locked:boolean;added:boolean}) {
 const {t,i18n}=useTranslation();const name=useIngredientName()(ingredient);const context=useMixture();const [editing,setEditing]=useState(false);const key=ingredientKey(entry);const format=(value:number)=>new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2}).format(value);
 return <motion.li className={`mixture-row ${added?'recently-added':''}`} layout initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.12}} data-mixture-ingredient={key}><div className="mixture-row-main"><IngredientVisual ingredient={ingredient}/><div className="mixture-row-copy"><h3>{name}</h3><p><span>{t('lab.grams',{amount:format(entry.grams)})}</span><span>{t('lab.percent',{amount:format(percent)})}</span></p></div><div className="mixture-row-actions"><button type="button" disabled={locked} aria-label={t('lab.editIngredient',{name})} onClick={()=>setEditing(!editing)} aria-expanded={editing}><Pencil size={15}/></button><button type="button" disabled={locked} aria-label={t('lab.removeIngredient',{name})} onClick={()=>context.dispatch({type:'remove',key})}><Trash2 size={15}/></button></div></div>{editing&&<QuantityControls key={entry.grams} ingredient={ingredient} initial={entry.grams} disabled={locked} compact submitLabel={t('lab.applyQuantity')} onCancel={()=>setEditing(false)} onCommit={(grams)=>{updateIngredient(context.history.present,key,grams);context.dispatch({type:'update',key,grams});setEditing(false);}}/>}</motion.li>;
}
function ResetDialog({onCancel,onConfirm}:{onCancel:()=>void;onConfirm:()=>void}) {
 const {t}=useTranslation();const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const node=ref.current;const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;node?.showModal();return()=>{node?.close();if(previous?.isConnected&&!previous.matches(':disabled'))previous.focus();else document.getElementById('lab-mixture')?.focus();};},[]);
 return <dialog ref={ref} className="lab-reset-dialog" aria-labelledby="reset-lab-title" aria-describedby="reset-lab-description" onCancel={(event)=>{event.preventDefault();onCancel();}} onClick={(event)=>{if(event.target===event.currentTarget)onCancel();}}><h2 id="reset-lab-title">{t('lab.resetTitle')}</h2><p id="reset-lab-description">{t('lab.resetDescription')}</p><div><button type="button" className="button button-secondary" onClick={onCancel} autoFocus>{t('lab.cancel')}</button><button type="button" className="button button-primary" onClick={onConfirm}>{t('lab.reset')}</button></div></dialog>;
}
export function CurrentMixture({onReset,locked=false,addedKey=null}:{onReset:()=>void;locked?:boolean;addedKey?:string|null}) {
 const {t,i18n}=useTranslation();const context=useMixture();const name=useIngredientName();const [confirm,setConfirm]=useState(false);const resetButton=useRef<HTMLButtonElement>(null);const entries=context.history.present.entries;const percentages=ingredientPercentages(entries);const total=totalWeight(entries);const format=(value:number)=>new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2}).format(value);
 function close(){setConfirm(false);resetButton.current?.focus();}

 return <section className="current-mixture" id="lab-mixture" tabIndex={-1} aria-labelledby="mixture-title">
   <div className="lab-selected-strip-heading"><h2 id="mixture-title">{t('lab.selectedIngredients')} <small>({entries.length})</small></h2><strong data-testid="mixture-total">{format(total)}<small>{t('lab.gramSymbol')}</small></strong>   <div className="mixture-history" role="group" aria-label={t('lab.currentMixture')}>
     <button type="button" aria-label={t('lab.undo')} title={t('lab.undo')} disabled={locked||!context.history.past.length||!context.ready} onClick={()=>context.dispatch({type:'undo'})}><Undo2 size={16}/></button>
     <button type="button" aria-label={t('lab.redo')} title={t('lab.redo')} disabled={locked||!context.history.future.length||!context.ready} onClick={()=>context.dispatch({type:'redo'})}><Redo2 size={16}/></button>
     <button ref={resetButton} type="button" className="reset-lab-button" aria-label={t('lab.reset')} title={t('lab.reset')} disabled={locked||!entries.length||!context.ready} onClick={()=>setConfirm(true)}><RotateCcw size={16}/></button>
   </div></div>
   {!entries.length ? <p className="lab-selected-empty">{t('lab.selectedEmpty')}</p> : <>
     <div className="composition-bar" role="img" aria-label={t('lab.compositionLabel',{count:entries.length})}>{entries.map((entry,index)=>{const ingredient=context.ingredients.find((item)=>item.key===ingredientKey(entry));return ingredient?<span key={ingredient.key} style={{flexGrow:percentages[index]!.fraction,backgroundColor:ingredient.illustrativeColor}} title={name(ingredient)+' · '+format(percentages[index]!.percent)+'%'}/>:null;})}</div>
     <ul className="mixture-list"><AnimatePresence initial={false}>{entries.map((entry,index)=>{const ingredient=context.ingredients.find((item)=>item.key===ingredientKey(entry));return ingredient?<MixtureRow key={ingredient.key} entry={entry} ingredient={ingredient} percent={percentages[index]!.percent} locked={locked} added={addedKey===ingredient.key}/>:null;})}</AnimatePresence></ul>
   </>}

   {confirm&&<ResetDialog onCancel={close} onConfirm={()=>{context.dispatch({type:'reset'});onReset();close();}}/>}
 </section>;
}
