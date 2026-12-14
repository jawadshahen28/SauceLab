import { ExperimentLoader } from '../features/experiments/ExperimentLoader';
import { SaveRecipeButton } from '../features/my-lab/SaveRecipeButton';
import { SavedRecipeLoader } from '../features/my-lab/SavedRecipeLoader';
import { useState } from 'react';
import { ArrowRight, CirclePlay, ArrowDown, Check, FlaskConical, Info, Lightbulb, Sparkles, WandSparkles, X, Beef, Sandwich, Salad, Utensils } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { ingredientKey } from '@saucelab/shared';
import { useMixture } from '../features/lab/mixtureContext';
import { useIngredientName } from '../features/lab/ingredientName';
import { FlavorAnalysis } from '../features/lab/FlavorAnalysis';
import { IngredientShelf } from '../features/lab/IngredientShelf';
import { SteelBowl } from '../features/lab/SteelBowl';
import { CurrentMixture } from '../features/lab/CurrentMixture';
import { PageLoader } from '../components/PageLoader';
import { productDetailsPath } from '../features/products/catalog';
import { usePouring } from '../features/lab/usePouring';
import { presentedEntries } from '../features/lab/pouring';
import type { LabIngredient } from '../features/lab/ingredients';
import { useMixing } from '../features/lab/useMixing';
import { MixingControls } from '../features/lab/MixingControls';
import { blendTexture, type MixingMode } from '../features/lab/mixing';
import { LabAnalysisProvider } from '../features/lab/LabAnalysisProvider';
import { useRecipeApplication } from '../features/lab/useRecipeApplication';
import { AssistantDrawer } from '../features/assistant/AssistantDrawer';
import '../styles/lab-redesign.css';
import '../styles/lab-final.css';

type ProductPairing = NonNullable<LabIngredient['product']>['pairings'][number];

function PairingSuggestions({ pairings }: { pairings: readonly ProductPairing[] }) {
  const { t } = useTranslation();
  const icons = { burgers: Sandwich, chicken: Beef, fries: Utensils, grilledVegetables: Salad, sandwiches: Sandwich, salads: Salad, wraps: Sandwich, grilledMeats: Beef, rice: Utensils, snacks: Utensils };
  return (
    <section className="lab-pairings" aria-labelledby="lab-pairings-title">
      <div className="lab-side-heading">
        <Lightbulb size={17} aria-hidden="true" />
        <h3 id="lab-pairings-title">{t('lab.suggestedFoods')}</h3>
      </div>
      {pairings.length ? (
        <ul>{pairings.slice(0, 4).map((pairing) => { const Icon = icons[pairing]; return <li key={pairing}><Icon size={22} aria-hidden="true" />{t(`catalog.pairings.${pairing}`)}</li>; })}</ul>
      ) : (
        <p>{t('lab.noPairings')}</p>
      )}
      <small>{t('lab.pairingNote')}</small>
    </section>
  );
}

function AiHelperCard({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="lab-ai-helper" aria-labelledby="lab-ai-title">
      <div className="lab-ai-heading">
        <Sparkles size={17} aria-hidden="true" />
        <h3 id="lab-ai-title">{t('lab.ai.title')}</h3>
        <span>{t('assistant.helperBadge')}</span>
      </div>
      <button className="assistant-open-button" type="button" aria-haspopup="dialog" onClick={onOpen}>{t('assistant.chat')}<Sparkles size={16} aria-hidden="true" /></button>

    </section>
  );
}

export function InteractiveLabPage() {
  const context = useMixture();
  return <LabAnalysisProvider key={context.scope}><InteractiveLabWorkspace /></LabAnalysisProvider>;
}

function InteractiveLabWorkspace() {
  const { t, i18n } = useTranslation();
  const context = useMixture();
  const [tipsOpen,setTipsOpen] = useState(false);
  const [costHost, setCostHost] = useState<HTMLDivElement | null>(null);
  const name = useIngredientName();
  const pouring = usePouring();
  const draft = context.history.present;
  const mixing = useMixing(draft, (operation) => context.dispatch({ type: 'mix', draftId: operation.draftId, composition: operation.composition }), pouring.isActive);
  const application = useRecipeApplication(pouring, mixing);
  const locked = pouring.active || mixing.active || application.busy || Boolean(context.recipeApplication);
  const texture = blendTexture(draft.entries, context.ingredients);
  const [params, setParams] = useSearchParams();
  const productIds = params.getAll('product');
  const supportingIds = params.getAll('ingredient');
  const supplied = productIds.length + supportingIds.length;
  const selected = supplied === 1
    ? context.ingredients.find((ingredient) => ingredient.sourceType === (productIds.length ? 'progress-product' : 'supporting-ingredient') && ingredient.id === (productIds[0] ?? supportingIds[0]))
    : undefined;
  const invalid = supplied > 0 && !selected;
  const stageIngredient = pouring.active ? pouring.frame?.operation.ingredient : selected;
  const bowlEntries = pouring.active && pouring.frame && !pouring.reduced
    ? presentedEntries(pouring.frame.operation, pouring.frame.progress)
    : draft.entries;
  const format = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 }).format(value);
  const pairingProducts = context.ingredients.filter((ingredient) => ingredient.product && draft.entries.some((entry) => ingredientKey(entry) === ingredient.key));
  const pairingSources = pairingProducts.length ? pairingProducts : selected?.product ? [selected] : [];
  const pairings = [...new Set(pairingSources.flatMap((ingredient) => ingredient.product?.pairings ?? []))];

  function select(ingredient: LabIngredient) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete('product');
      next.delete('ingredient');
      next.set(ingredient.sourceType === 'progress-product' ? 'product' : 'ingredient', ingredient.id);
      return next;
    }, { replace: true });
    if (window.matchMedia('(max-width:700px)').matches) {
      requestAnimationFrame(() => document.getElementById('lab-workbench')?.scrollIntoView({ behavior: pouring.reduced ? 'instant' : 'smooth', block: 'start' }));
    }
  }

  function add(grams: number) {
    if (!selected || !context.ready || pouring.isActive() || mixing.isActive() || application.isActive() || context.recipeApplication) return;
    pouring.start(selected, grams, context.history.present, () => context.dispatch({ type: 'add', ingredient: selected, grams }));
    if (window.matchMedia('(max-width:700px), (max-height:500px)').matches) {
      document.getElementById('lab-workbench')?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }

  function mix(mode: MixingMode) {
    if (!context.ready || pouring.isActive() || application.isActive() || context.recipeApplication) return;
    mixing.start(mode);
    const workbench = document.getElementById('lab-workbench');
    if (workbench && (workbench.getBoundingClientRect().bottom > innerHeight || window.matchMedia('(max-width:700px), (max-height:500px)').matches)) {
      workbench.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }

  function setAssistant(open: boolean) {
    setParams(previous => { const next = new URLSearchParams(previous); if (open) next.set('assistant', 'chat'); else next.delete('assistant'); return next; }, { replace: true });
  }

  function clearSelection() {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete('product');
      next.delete('ingredient');
      return next;
    }, { replace: true });
  }

  return (
    <section className="interactive-lab sl-final" aria-labelledby="lab-title">
      <div className="lab-atmosphere" aria-hidden="true" />
      <ExperimentLoader locked={Boolean(locked)} onApply={application.start} />
      <SavedRecipeLoader locked={Boolean(locked)} onApply={application.start} />
      <AssistantDrawer open={params.get('assistant') === 'chat'} onClose={() => setAssistant(false)} busy={locked} onApply={(proposal, expected) => {
        if (!application.start(proposal, expected)) return false;
        // Bring the existing stage into view after the overlay closes, so queued pours are visible.
        requestAnimationFrame(() => document.getElementById('lab-workbench')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
        return true;
      }} />
      {application.status && <aside className="recipe-application-toast" aria-label={t('assistant.application.title')}>
        <p role="status">{t(`assistant.application.${application.status.phase}`, { accepted: application.status.accepted, total: application.status.total })}</p>
        {application.status.error && <p role="alert">{t(`assistant.errors.${application.status.error}`)}</p>}
        {application.busy ? <button type="button" disabled={application.status.phase === 'cancelling'} onClick={application.cancel}>{t('assistant.application.cancel')}</button> : <button type="button" onClick={application.dismiss}>{t('assistant.application.dismiss')}</button>}
      </aside>}
      <div className="lab-container">
        <div className="lab-page-heading">
          <div>
            <p className="eyebrow"><FlaskConical size={15} aria-hidden="true" />{t('lab.eyebrow')}</p>
            <h1 id="lab-title"><Trans i18nKey="lab.title" components={{ em: <em /> }} /></h1>
            <p>{t('lab.intro')}</p>
          </div>

        </div>

        <nav className="lab-mobile-jumps" aria-label={t('lab.workflow')}>
          <a href="#lab-shelf">{t('lab.jumpIngredients')}</a>
          <a href="#lab-workbench">{t('lab.jumpBowl')}</a>
          <a href="#lab-mixture">{t('lab.jumpMixture')}</a>
        </nav>

        {context.notice && (
          <div className="lab-notice" role="note">
            <p>{t(`lab.notices.${context.notice}`)}</p>
            <button type="button" aria-label={t('lab.dismiss')} onClick={context.dismiss}><X size={16} /></button>
          </div>
        )}
        {context.guestConflict && (
          <div className="lab-notice lab-transfer">
            <p>{t('lab.guestConflict')}</p>
            <button type="button" disabled={locked} onClick={() => context.resolveGuest(true)}>{t('lab.useGuestDraft')}</button>
            <button type="button" disabled={locked} onClick={() => context.resolveGuest(false)}>{t('lab.keepAccountDraft')}</button>
          </div>
        )}
        {invalid && context.ready && <p role="alert" className="invalid-selection">{t('labPreview.invalid')} <Link to="/lab">{t('labPreview.clear')}</Link></p>}

        <div className="lab-workspace">
          <IngredientShelf selected={selected?.key ?? null} onSelect={select} onCommit={add} disabled={locked} />

          <section className="lab-workbench" id="lab-workbench" aria-label={t('lab.workbench')}>
            <div className="lab-animation-stage" data-stage="bottle-and-bowl" data-pour-phase={pouring.phase} data-mix-phase={mixing.active ? mixing.phase : 'idle'}>
              <div className={`selected-bottle-stage${stageIngredient ? ' selected-product-panel' : ''}`} data-stage="selected-bottle" aria-busy={locked}>
                <SteelBowl
                  entries={bowlEntries}
                  ingredients={context.ingredients}
                  {...(stageIngredient ? { selected: stageIngredient } : {})}
                  {...(pouring.active && pouring.frame ? { operation: pouring.frame.operation, progress: pouring.frame.progress } : {})}
                  {...(draft.blend ? { blend: draft.blend } : {})}
                  {...(mixing.active && mixing.frame ? { mixing: mixing.frame, ...(mixing.frame.operation.mode === 'manual' ? { manual: mixing } : {}) } : {})}
                  reduced={pouring.reduced}
                />
                <div className={`selected-ingredient-copy${locked ? ' is-pouring' : ''}`}>
                  {stageIngredient ? (
                    <>
                      <p className="eyebrow">{t(stageIngredient.proposed ? 'lab.proposedShort' : 'lab.selectedSauce')}</p>
                      <h2>{name(stageIngredient)}</h2>
                      {stageIngredient.product && <Link className="lab-product-link" to={productDetailsPath(stageIngredient.product)}>{t('catalog.viewDetails')}</Link>}
                    </>
                  ) : (
                    <div className="no-selected-bottle">
                      <FlaskConical size={26} aria-hidden="true" />
                      <p>{t('lab.selectPrompt')}</p>
                      <a href="#lab-shelf">{t('lab.chooseIngredient')}<ArrowDown size={15} aria-hidden="true" /></a>
                    </div>
                  )}
                </div>
              </div>
              <div className="pour-feedback" aria-live="polite" aria-atomic="true">
                {pouring.active && pouring.frame ? (
                  <>
                    <p>{t('lab.pour.progress', { amount: format(pouring.frame.operation.grams), name: name(pouring.frame.operation.ingredient) })}</p>
                    <button type="button" onClick={pouring.finish}>{t('lab.pour.finish')}</button>
                    <div role="progressbar" aria-label={t('lab.pour.progressLabel')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pouring.frame.progress * 100)}>
                      <span style={{ transform: `scaleX(${pouring.frame.progress})` }} />
                    </div>
                  </>
                ) : null}
              </div>
            </div>
            {!context.ready && <PageLoader />}
            <CurrentMixture locked={locked} addedKey={locked ? null : pouring.frame?.operation.ingredient.key ?? null} onReset={() => { mixing.cancel(); clearSelection(); }} />
            <MixingControls draft={draft} mixing={mixing} pouring={pouring.active || application.busy || Boolean(context.recipeApplication)} ready={context.ready} dryOnly={texture.dryOnly} onStart={mix} />
            <div className="lab-live-message" aria-live="polite" aria-atomic="true">
              {context.error ? <p role="alert" className="lab-field-error">{t(`lab.errors.${context.error}`)}</p> : !locked && context.message && context.message !== 'mixed' ? <p key={context.sequence} role="status"><Check size={15} aria-hidden="true" />{t(`lab.messages.${context.message}`)}</p> : null}
            </div>
            <details className="bowl-illustration-note">
              <summary><Info size={13} aria-hidden="true" />{t('lab.pour.visualInfo')}</summary>
              <p>{t('lab.pour.visualExplanation')}</p>
              <p>{t('lab.mix.explanation')}</p>
              <p>{t('lab.localDraftNote')}</p>
            </details>
          </section>

          <aside className="lab-analysis-column" aria-label={t('lab.reviewStep')}>
            <FlavorAnalysis key={context.scope} costHost={costHost} pairings={<PairingSuggestions pairings={pairings} />} helper={<AiHelperCard onOpen={() => setAssistant(true)} />} />
          </aside>
        </div>

        <section className="lab-action-bar" aria-label={t('lab.actions.title')}>
          <div className="lab-action-tip">
            <CirclePlay className="toolbar-play" size={32} aria-hidden="true" />
            <div className="toolbar-tip-copy"><h2>{t('lab.actions.tips')}</h2><p>{pairings.length ? pairings.slice(0,3).map(pairing=>t(`catalog.pairings.${pairing}`)).join(t('analysis.joiner')) : t('costCalculator.tipText')}</p></div>
            <button type="button" aria-label={t('costCalculator.reviewTips')} aria-expanded={tipsOpen} aria-controls="toolbar-tips" onClick={()=>setTipsOpen(value=>!value)}><ArrowRight size={20} aria-hidden="true" /></button>
            {tipsOpen&&<aside id="toolbar-tips" className="toolbar-tip-detail"><strong>{t('lab.actions.tips')}</strong><p>{pairings.length?pairings.map(pairing=>t(`catalog.pairings.${pairing}`)).join(t('analysis.joiner')):t('lab.noPairings')}</p><small>{t('lab.pairingNote')}</small></aside>}
          </div>
          <div className="lab-toolbar-actions">
            <SaveRecipeButton locked={Boolean(locked)} />
            <div ref={setCostHost} className="lab-cost-host" />
            <button className="lab-toolbar-optimize" type="button" onClick={() => { setParams(previous=>{const next=new URLSearchParams(previous);next.set('assistant','chat');next.set('optimize','1');return next;},{replace:true}); }}><WandSparkles size={19} aria-hidden="true" /><span>{t('lab.actions.optimize')}</span></button>
          </div>
        </section>
      </div>
    </section>
  );
}
