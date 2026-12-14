import { RestaurantCalculator } from '../lab/RestaurantCalculator';
import { useSearchParams } from 'react-router';
import { DevelopmentControls } from './DevelopmentControls';
import { defaultDevelopment } from './developmentDefaults';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BrainCircuit, Plus, Send, X, FlaskConical, Sparkles, ArrowUpRight, SlidersHorizontal, Utensils, Coins, ChevronDown, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { assistantRequestSchema, buildAssistantContext, currencies, mixingStatus, normalizeQuantityInput, type MixtureDraft, type RecipeProposal } from '@saucelab/shared';
import { useIngredientName } from '../lab/ingredientName';
import { useAuth } from '../auth/authContext';
import { useCatalog } from '../products/catalogContext';
import { useMixture } from '../lab/mixtureContext';
import { useLabAnalysis } from '../lab/analysisContext';
import { useAssistantChat } from './useAssistantChat';
import { RecipeProposalCard } from './RecipeProposalCard';
import { containDialogFocus } from './dialogKeyboard';
import '../../styles/assistant.css';
import './smart-optimization.css';
import { SimpleOptimization, type SimpleGoal } from './SimpleOptimization';
import { consentDisclosureVersion, useAssistantConsent } from './useAssistantConsent';

function ReplaceConfirmation({ hasMixture, additive, onCancel, onConfirm }: { additive:boolean; hasMixture: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null; const dialog = ref.current; dialog?.showModal(); return () => { dialog?.close(); if (previous?.isConnected) previous.focus({ preventScroll: true }); }; }, []);
  return <dialog ref={ref} className="assistant-confirm" aria-labelledby="assistant-replace-title" onKeyDown={containDialogFocus} onCancel={event => { event.preventDefault(); event.stopPropagation(); onCancel(); }}><h2 id="assistant-replace-title">{t(additive?'development.confirmAdditions':hasMixture ? 'assistant.replaceTitle' : 'assistant.emptyApplyTitle')}</h2><p>{t(additive?'development.additiveConfirmation':hasMixture ? 'assistant.replaceDescription' : 'assistant.emptyApplyDescription')}</p><div><button type="button" autoFocus onClick={onCancel}>{t('lab.cancel')}</button><button type="button" onClick={onConfirm}>{t(hasMixture ? 'assistant.confirmApply' : 'assistant.confirmEmptyApply')}</button></div></dialog>;
}

export function AssistantDrawer({ open, onClose, busy, onApply }: { open: boolean; onClose: () => void; busy: boolean; onApply: (proposal: RecipeProposal, expected: MixtureDraft) => boolean }) {
  const { t, i18n } = useTranslation(), context = useMixture(), analysis = useLabAnalysis(), auth = useAuth(), user = auth.user;
  const catalog = useCatalog(), recoveryAttempts = useRef({ session: 0, catalog: 0 });
  const ref = useRef<HTMLDialogElement>(null), composerRef = useRef<HTMLTextAreaElement>(null), historyRef = useRef<HTMLDivElement>(null);
  const costRequestRef=useRef(0);
  const submissionRef=useRef<{text:string;scope:string;optimized:boolean}|null>(null);
  const [params,setParams]=useSearchParams(); const [constraints,setConstraints]=useState(false); const [development,setDevelopment]=useState<typeof defaultDevelopment>(() => ({...defaultDevelopment, goal:'balance'}));
  const [composer, setComposer] = useState('');
  const [panel,setPanel]=useState<'simple'|'optimization'|'restaurant'|null>(null);
  const [restaurantOpen,setRestaurantOpen]=useState(false);
  const ingredientName=useIngredientName();
  const optimizing=panel==='simple'||params.has('optimize');
  const constrained=constraints||optimizing;
  const toolsOpen=panel==='optimization'||panel==='restaurant';
  function closeTools(){setPanel(null);ref.current?.querySelector<HTMLElement>('.assistant-tools-toggle')?.focus({preventScroll:true});}
  useLayoutEffect(()=>{const node=composerRef.current;if(node){node.style.height='auto';node.style.height=Math.min(node.scrollHeight,144)+'px';}},[composer,open]);
  const consentScope=auth.status==='ready'?context.scope:null;
  const disclosureVersion=consentDisclosureVersion(['en','ar','tr'].flatMap(language=>['assistant.externalDisclosure','assistant.purchasePrivacy','assistant.sharePurchaseData','assistant.smart.submissionConsent'].map(field=>String(i18n.getResource(language,'translation',field)))));
  const consent=useAssistantConsent(consentScope,disclosureVersion), externalConsent=consent.accepted;
  const [sharePurchaseData,setSharePurchaseData]=useState(false);
  const [simpleGoal,setSimpleGoal]=useState<SimpleGoal>('balance'), [heatChoice,setHeatChoice]=useState<'reduceHeat'|'increaseHeat'|'balance'>('reduceHeat'), [customOptimization,setCustomOptimization]=useState('');
  const optimizeEntryRef=useRef(false);
  useEffect(()=>{if(optimizing&&!optimizeEntryRef.current){setDevelopment(previous=>({...previous,targetGrams:previous.operation==='additive'?analysis.flavor.totalGrams+30:analysis.flavor.totalGrams||100}));}optimizeEntryRef.current=optimizing;},[optimizing,analysis.flavor.totalGrams]);
  const [planning, setPlanning] = useState({ budget: '', currency: 'TRY', serving: '', batch: '', servings: '' });
  const [pending, setPending] = useState<{ proposal: RecipeProposal; expected: MixtureDraft } | null>(null), [applyError, setApplyError] = useState(false);
  const [previousConsent,setPreviousConsent]=useState(externalConsent);
  if(previousConsent!==externalConsent){setPreviousConsent(externalConsent);if(!externalConsent){setSharePurchaseData(false);setPlanning({budget:'',currency:'TRY',serving:'',batch:'',servings:''});setPending(null);setComposer('');setCustomOptimization('');setDevelopment({...defaultDevelopment,goal:'balance',targetGrams:analysis.flavor.totalGrams||100});setSimpleGoal('balance');}}
  const language = i18n.resolvedLanguage === 'ar' || i18n.resolvedLanguage === 'tr' ? i18n.resolvedLanguage : 'en';
  const accountMode = user?.accountType ?? 'guest';
  const chat = useAssistantChat(open, (message, history) => {
    if (!context.ready || !externalConsent || !consentScope || context.scope!==consentScope) throw new Error('Culinary context or consent is not ready');
    const grams = (value: string) => value.trim() ? Number(normalizeQuantityInput(value)) : null;
    const available = new Set(context.ingredients.map(item => item.key));
    const request = assistantRequestSchema.parse({ version: 1, message, history, entries: context.history.present.entries, prices: sharePurchaseData ? analysis.prices.filter(price => available.has(`${price.sourceType}:${price.ingredientId}`)) : [], language, accountMode,
      development:constrained?{...development,maxCost:sharePurchaseData?development.maxCost:null,maxServingCost:sharePurchaseData?development.maxServingCost:null}:undefined,
      externalProcessingConsent: externalConsent, sharePurchaseData, mixtureState: mixingStatus(context.history.present),
      nutrition: { mode: analysis.mode, servingGrams: analysis.nutrition.servingGrams, batchGrams: analysis.nutrition.batchGrams },
      restaurant: { budget: sharePurchaseData && planning.budget.trim() ? { amount: normalizeQuantityInput(planning.budget), currency: planning.currency } : null, servingGrams: grams(planning.serving), targetBatchGrams: grams(planning.batch), servings: grams(planning.servings) }
    });
    return { request, context: buildAssistantContext(request, analysis.products, accountMode) };
  }, {allowed:externalConsent&&Boolean(consentScope),scope:consentScope});
  useEffect(()=>{
    if(!open){recoveryAttempts.current={session:0,catalog:0};return;}
    if(chat.availability!=='ready')return;
    const sessionFailed=auth.status==='error'&&recoveryAttempts.current.session<3;
    const catalogFailed=catalog.status==='fallback'&&recoveryAttempts.current.catalog<3;
    if(!sessionFailed&&!catalogFailed)return;
    // Retry the existing read-only identity/catalog loaders; never assume a guest
    // identity, grant consent, or send the user's message during recovery.
    const timer=setTimeout(()=>{
      if(sessionFailed){recoveryAttempts.current.session++;auth.retry();}
      if(catalogFailed){recoveryAttempts.current.catalog++;catalog.retry();}
    },1000);
    return()=>clearTimeout(timer);
  },[open,chat.availability,auth,catalog]);
  useEffect(() => {
    const request=analysis.costOptimization;if(!request||costRequestRef.current===request.id)return;costRequestRef.current=request.id;
    setPanel('simple');setSimpleGoal('cost');
    setCustomOptimization(t('costCalculator.aiPrompt'));
    setPlanning(previous=>({...previous,serving:request.serving}));
    setDevelopment(previous=>({...previous,goal:'similarCost',servingGrams:Number(request.serving),currency:request.currency,targetGrams:analysis.flavor.totalGrams||100}));
    setConstraints(true);
    // This only prepares the existing composer. Consent and Send remain explicit.
  },[analysis.costOptimization,t,analysis.flavor.totalGrams]);
  const headerAvailability=chat.error&&['unavailable','invalidKey','unsupportedModel','quota','timeout','serviceBusy'].includes(chat.error)?'unavailable':chat.availability;
  useEffect(() => {
    const dialog = ref.current; if (!dialog) return;
    if (open && !dialog.open) {
      const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      return () => { dialog.close(); if (previous?.isConnected && previous !== document.body) previous.focus({ preventScroll: true }); };
    }
  }, [open]);
  useEffect(() => { if(open){const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;historyRef.current?.scrollTo({top:optimizing?0:chat.messages.length?historyRef.current.scrollHeight:0,behavior:reduced||!chat.messages.length||optimizing?'instant':'smooth'});} },[chat.messages,chat.loading,chat.error,open,optimizing]);
  useEffect(()=>{if(!open)return;const viewport=window.visualViewport;const update=()=>{ref.current?.style.setProperty('--assistant-viewport-height',`${viewport?.height??window.innerHeight}px`);ref.current?.style.setProperty('--assistant-viewport-top',`${viewport?.offsetTop??0}px`);};update();viewport?.addEventListener('resize',update);viewport?.addEventListener('scroll',update);return()=>{viewport?.removeEventListener('resize',update);viewport?.removeEventListener('scroll',update);};},[open]);
  function apply(proposal: RecipeProposal, expected: MixtureDraft) { if (onApply(proposal, expected)) { setPending(null); setApplyError(false); onClose(); } else { setPending(null); setApplyError(true); } }
  function requestApply(proposal: RecipeProposal) { setApplyError(false); setPending({ proposal, expected: context.history.present }); }

  function sharePrices(value:boolean){setSharePurchaseData(value);chat.newChat();}
  function withdrawConsent(){submissionRef.current=null;consent.withdraw();chat.newChat();setSharePurchaseData(false);setPlanning({budget:'',currency:'TRY',serving:'',batch:'',servings:''});setPending(null);setComposer('');setCustomOptimization('');setDevelopment({...defaultDevelopment,goal:'balance'});setSimpleGoal('balance');}
  function chooseGoal(goal:SimpleGoal){setSimpleGoal(goal);setConstraints(true);setDevelopment(previous=>({...previous,goal:goal==='cost'?'reduceCost':goal==='cream'?'creamier':goal==='heat'?heatChoice:'balance'}));}
  function chooseHeat(goal: 'reduceHeat'|'increaseHeat'|'balance'){setHeatChoice(goal);setDevelopment(previous=>({...previous,goal}));}
  function finishSubmission(text:string,optimized:boolean){if(!chat.send(text))return;if(optimized){setConstraints(true);setPanel(null);setParams(previous=>{const next=new URLSearchParams(previous);next.delete('optimize');return next;},{replace:true});}else setComposer('');}
  function submitMessage(text:string,optimized=false){
    if(!text.trim()||!context.ready||!consentScope||chat.loading||toolsOpen)return;
    if(externalConsent){finishSubmission(text,optimized);return;}
    submissionRef.current={text,scope:consentScope,optimized};consent.grant();
  }
  useEffect(()=>{
    const submission=submissionRef.current;if(!submission)return;
    if(submission.scope!==consentScope){submissionRef.current=null;return;}
    if(!externalConsent)return;
    let cancelled=false;
    queueMicrotask(()=>{if(cancelled||submissionRef.current!==submission)return;submissionRef.current=null;finishSubmission(submission.text,submission.optimized);});
    return()=>{cancelled=true;};
  });
  function optimizeRecipe(){if(!context.history.present.entries.length)return;submitMessage(t('assistant.smart.prompt',{goal:t(`development.goals.${development.goal}`),request:customOptimization.trim()}),true);}
  const inlineDisclosure=<p className="assistant-inline-disclosure">{t('assistant.smart.submissionConsent')} {t('assistant.externalDisclosure')}</p>;
  function openCost(){onClose();window.setTimeout(()=>document.querySelector<HTMLButtonElement>('.lab-action-cost')?.click(),0);}
  const privacySettings=<section className="assistant-settings-privacy"><h4>{t('assistant.polish.privacy')}</h4><p>{t('assistant.externalDisclosure')}</p>{externalConsent&&<button type="button" onClick={withdrawConsent}>{t('assistant.smart.withdraw')}</button>}</section>;
  const advancedControls=<>        <DevelopmentControls enabled={constrained} onEnable={value=>{setConstraints(value);if(!value)setParams(previous=>{const next=new URLSearchParams(previous);next.delete('optimize');return next;},{replace:true});}} value={development} onChange={setDevelopment} />
        <details className="assistant-planning" open={restaurantOpen} onToggle={event=>setRestaurantOpen(event.currentTarget.open)}><summary>{t('assistant.restaurantTitle')}</summary><p>{t('assistant.planningNote')}</p><p>{t('assistant.purchasePrices', { count: analysis.prices.length })}</p>
          <label className="assistant-purchase-consent"><input type="checkbox" checked={sharePurchaseData} onChange={event => { setSharePurchaseData(event.target.checked); chat.newChat(); }} />{t('assistant.sharePurchaseData')}</label>
          <p>{t('assistant.purchasePrivacy')}</p>
          <div className="assistant-planning-fields">
            <label>{t('assistant.targetBudget')}<input value={planning.budget} inputMode="decimal" dir="ltr" maxLength={16} onChange={event => setPlanning({ ...planning, budget: event.target.value })} /></label>
            <div><label htmlFor="assistant-planning-currency">{t('analysis.currency')}</label><select id="assistant-planning-currency" value={planning.currency} onChange={event => setPlanning({ ...planning, currency: event.target.value })}>{currencies.map(code => <option key={code}>{code}</option>)}</select></div>
            <label>{t('assistant.servingWeight')}<input value={planning.serving} inputMode="decimal" dir="ltr" maxLength={13} onChange={event => setPlanning({ ...planning, serving: event.target.value })} /></label>
            <label>{t('assistant.batchWeight')}<input value={planning.batch} inputMode="decimal" dir="ltr" maxLength={13} onChange={event => setPlanning({ ...planning, batch: event.target.value })} /></label>
            <label>{t('assistant.servings')}<input value={planning.servings} inputMode="numeric" dir="ltr" maxLength={7} onChange={event => setPlanning({ ...planning, servings: event.target.value })} /></label>
          </div>
        </details></>;
  const number = (value: number) => new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(value);
  return <>
    <dialog ref={ref} className="assistant-drawer" aria-labelledby="assistant-drawer-title" aria-describedby="assistant-drawer-description" onKeyDown={containDialogFocus} onCancel={event => { event.preventDefault(); onClose(); }}>
      <header><div className="assistant-brand"><span className="assistant-brand-icon"><BrainCircuit size={23} aria-hidden="true" /></span><div><h2 id="assistant-drawer-title">{t('assistant.polish.brand')}</h2><span className={`assistant-header-status is-${headerAvailability}`} role="status"><i aria-hidden="true"/>{t(`assistant.polish.status.${headerAvailability}`)}</span></div></div><div className="assistant-header-actions"><button type="button" aria-label={t('assistant.newChat')} title={t('assistant.newChat')} onClick={() => {chat.newChat();setComposer('');composerRef.current?.focus();}}><Plus size={20} aria-hidden="true"/></button><button type="button" autoFocus onClick={onClose} aria-label={t('assistant.close')}><X size={20} aria-hidden="true"/></button></div></header>
      <div className="assistant-context-row"><details className="assistant-mixture"><summary id="assistant-drawer-description"><FlaskConical size={15} aria-hidden="true"/><span>{t('assistant.contextSummary',{amount:number(analysis.flavor.totalGrams),count:context.history.present.entries.length})}</span><ChevronDown size={14} aria-hidden="true"/></summary><div>{context.history.present.entries.length?<ul>{context.history.present.entries.map(entry=>{const ingredient=context.ingredients.find(i=>i.key===entry.sourceType+':'+entry.ingredientId);return <li key={entry.sourceType+':'+entry.ingredientId}><span>{ingredient?ingredientName(ingredient):t('analysis.unknownIngredient')}</span><bdi>{number(entry.grams)} {t('lab.gramSymbol')}</bdi></li>;})}</ul>:<p>{t('assistant.polish.emptyMixture')}</p>}</div></details><button className="assistant-tools-toggle" type="button" aria-label={t('assistant.polish.tools')} aria-expanded={toolsOpen} aria-controls="assistant-tools" onClick={()=>toolsOpen?closeTools():setPanel('optimization')}><SlidersHorizontal size={17} aria-hidden="true"/></button></div>
      <div className={`assistant-conversation ${optimizing?'is-optimizing':chat.messages.length?'has-messages':'is-empty'}`} ref={historyRef} inert={toolsOpen}>
        {optimizing?<SimpleOptimization selected={simpleGoal} heat={heatChoice} onGoal={chooseGoal} onHeat={chooseHeat} custom={customOptimization} onCustom={setCustomOptimization} onSubmit={optimizeRecipe} disclosure={inlineDisclosure} onBack={()=>{setPanel(null);setParams(previous=>{const next=new URLSearchParams(previous);next.delete('optimize');return next;},{replace:true});}} disabled={chat.loading||busy||!context.ready} empty={!context.history.present.entries.length} costComplete={Boolean(analysis.flavor.cost.total)} sharePrices={sharePurchaseData} onSharePrices={sharePrices} onCost={openCost} error={chat.error?t(`assistant.errors.${chat.error}`):null}>{!toolsOpen&&advancedControls}</SimpleOptimization>:<>
        {!chat.messages.length&&<section className="assistant-welcome"><div className="assistant-lab-art" aria-hidden="true"><span className="assistant-art-orbit"/><FlaskConical size={49} strokeWidth={1.25}/><Sparkles className="assistant-art-spark" size={20}/><span className="assistant-art-dot"/></div><span className="assistant-welcome-eyebrow">{t('assistant.polish.eyebrow')}</span><h3>{t('assistant.polish.welcome')}</h3><p>{t('assistant.polish.description')}</p><div className="assistant-starters" aria-label={t('assistant.starterTitle')}>
          {(['create','improve','cost','restaurant'] as const).map(key=>{const Icon={create:Sparkles,improve:FlaskConical,cost:Coins,restaurant:Utensils}[key];const needsMixture=['improve','cost'].includes(key);return <button type="button" key={key} disabled={needsMixture&&!context.history.present.entries.length} title={needsMixture&&!context.history.present.entries.length?t('development.emptyAction'):undefined} onClick={()=>{if(key==='restaurant'){setPanel('restaurant');return;}const message=t(`assistant.starters.${key==='create'?'burger':key==='cost'?'budget':'improve'}`);if(!externalConsent||!chat.send(message)){setComposer(message);composerRef.current?.focus();}}}><span className="assistant-suggestion-icon"><Icon size={19}/><ArrowUpRight size={13}/></span><strong>{t(`assistant.polish.suggestions.${key}.title`)}</strong><small>{t(`assistant.polish.suggestions.${key}.description`)}</small></button>;})}
        </div></section>}
        <div role="log" aria-label={t('assistant.conversation')} aria-live="polite" aria-relevant="additions text">
          {chat.messages.map(message => <article key={message.id} className={`assistant-message is-${message.role}`}><strong>{t(message.role === 'user' ? 'assistant.you' : 'lab.ai.title')}</strong><p dir="auto">{message.content}</p>{message.totalGrams !== undefined && <small>{t('assistant.sentContext', { amount: number(message.totalGrams) })}</small>}{message.production&&<details className="assistant-production"><summary>{t('development.restaurant')}</summary><RestaurantCalculator initial={message.production} entries={message.productionEntries??[]}/></details>} {message.proposals?.map(proposal => <RecipeProposalCard goal={message.goal} optimized={Boolean(message.optimized)} key={proposal.id} proposal={proposal} busy={busy || !context.ready || context.guestConflict} onApply={requestApply} />)}</article>)}
        </div>
        {chat.loading&&<div className="assistant-loading" role="status"><BrainCircuit size={18} aria-hidden="true"/><span className="assistant-typing" aria-hidden="true"><i/><i/><i/></span><span className="sr-only">{t('assistant.loading')}</span></div>}
        {chat.error && <div className="assistant-error" role="alert"><p>{t(`assistant.errors.${chat.error}`)}</p>{chat.canRetry && <button type="button" onClick={chat.retry} disabled={chat.loading}>{t('assistant.retry')}</button>}</div>}
        {applyError && <p className="assistant-error" role="alert">{t('assistant.errors.changed')}</p>}

        </>}
      </div>
      <section id="assistant-tools" className="assistant-tools-panel" hidden={!toolsOpen} aria-label={t('assistant.polish.tools')}><div className="assistant-tools-heading"><h3>{t('assistant.polish.tools')}</h3><button type="button" onClick={closeTools} aria-label={t('assistant.polish.closeTools')}><X size={18}/></button></div><p className="assistant-tools-intro">{t('assistant.polish.toolsDescription')}</p>
        {toolsOpen&&<>{advancedControls}{privacySettings}</>}
      </section>
      <form hidden={optimizing} inert={toolsOpen||optimizing} className="assistant-composer" onSubmit={event=>{event.preventDefault();submitMessage(composer);}}>

        {inlineDisclosure}
        <div className="assistant-input-shell"><label className="sr-only" htmlFor="assistant-message">{t('assistant.messageLabel')}</label><textarea id="assistant-message" ref={composerRef} value={composer} onChange={event=>setComposer(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit();}}} maxLength={2000} rows={1} placeholder={t('assistant.placeholder')}/><div className="assistant-input-footer"><span><FlaskConical size={13} aria-hidden="true"/>{t('assistant.polish.contextAttached')}</span><button className="assistant-send" type="submit" aria-label={t('assistant.send')} disabled={!context.ready||chat.loading||!composer.trim()}><Send size={17} aria-hidden="true"/></button></div></div>
        <div className="assistant-composer-hint"><span>{t('assistant.polish.untestedNote')}</span><span>{t('assistant.polish.keyboardHint')}</span></div>
        <details className="assistant-privacy"><summary><ShieldCheck size={12} aria-hidden="true"/>{t('assistant.smart.powered')}<span aria-hidden="true">&#183;</span>{t('assistant.polish.privacy')}</summary><div><p>{t('assistant.externalDisclosure')}</p><button type="button" onClick={withdrawConsent}>{t('assistant.smart.withdraw')}</button></div></details>
      </form>
    </dialog>
    {pending && externalConsent && <ReplaceConfirmation additive={pending.proposal.operation==='additive'} hasMixture={Boolean(pending.expected.entries.length)&&pending.proposal.operation!=='additive'} onCancel={() => setPending(null)} onConfirm={() => apply(pending.proposal, pending.expected)} />}
  </>;
}
