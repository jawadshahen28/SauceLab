import { RecipeComparison } from './RecipeComparison';
import { IngredientVisual } from '../lab/IngredientVisual';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { analyzeMixture, analyzeNutrition, resultingRecipe, ingredientKey, sensoryDimensions, validateRecipeProposal, type RecipeProposal } from '@saucelab/shared';
import { useMixture } from '../lab/mixtureContext';
import { useLabAnalysis } from '../lab/analysisContext';
import { useIngredientName } from '../lab/ingredientName';

export function RecipeProposalCard({ proposal, busy, onApply, goal, optimized=false }: { optimized?:boolean; goal?:string|undefined; proposal: RecipeProposal; busy: boolean; onApply: (proposal: RecipeProposal) => void }) {
  const { t, i18n } = useTranslation(), context = useMixture(), analysis = useLabAnalysis(), name = useIngredientName();
  const id = useId(), [view, setView] = useState<'preview' | 'compare' | null>(null);
  const [kept,setKept]=useState(false);
  const available = useMemo(() => new Set(context.ingredients.map(item => item.key)), [context.ingredients]);
  const validated = useMemo(() => { try { return validateRecipeProposal(proposal, available); } catch { return null; } }, [proposal, available]);
  const effective=useMemo(()=>{try{return validated?.operation==='additive'?resultingRecipe(validated.baseEntries??[],validated.entries):validated?.entries??[];}catch{return [];}},[validated]);
  const calculated = useMemo(() => {
    if (!validated) return null;
    const data = analysis.products.map(({ id, ingredientLabels, nutritionData }) => ({ id, ingredientLabels, nutritionData }));
    const keys = new Set(effective.map(ingredientKey));
    return {
      flavor: analyzeMixture({ entries: effective, prices: analysis.prices.filter(price => keys.has(ingredientKey(price))) }, { products: data }),
      nutrition: analyzeNutrition({ entries: validated.entries, mode: analysis.mode, servingGrams: analysis.nutrition.servingGrams, batchGrams: analysis.nutrition.batchGrams }, data)
    };
  }, [validated, effective, analysis.products, analysis.prices, analysis.mode, analysis.nutrition.servingGrams, analysis.nutrition.batchGrams]);
  const number = (value: number | null) => value === null ? t('analysis.unknown') : new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 }).format(value);
  const ingredientName = (key: string) => { const ingredient = context.ingredients.find(item => item.key === key); return ingredient ? name(ingredient) : t('analysis.unknownIngredient'); };
  if (!validated || !calculated) return <p className="assistant-error" role="alert">{t('assistant.errors.unknownIngredient')}</p>;
  const { flavor, nutrition } = calculated;
  const detailMarkup=view && <div id={`${id}-detail`} className="assistant-proposal-detail">{validated.pairing&&<p>{validated.pairing}</p>}{validated.reasoning&&<p>{validated.reasoning}</p>}{validated.direction&&<p>{validated.direction}</p>}
      {view === 'preview' && <><h4>{t('assistant.preparation')}</h4><ol>{validated.steps.map((step, index) => <li key={index}>{step}</li>)}</ol></>}
      {view==='compare'&&<RecipeComparison entries={effective} goal={goal}/>}
      <p className="analysis-note">{t('assistant.engineOnly')}</p>
      <table><caption>{t(view === 'compare' ? 'assistant.comparison' : 'assistant.calculatedAnalysis')}</caption><thead><tr><th scope="col">{t('assistant.metric')}</th>{view === 'compare' && <th scope="col">{t('assistant.current')}</th>}<th scope="col">{t('assistant.proposal')}</th></tr></thead><tbody>
        <tr><th scope="row">{t('lab.totalWeight')}</th>{view === 'compare' && <td>{number(analysis.flavor.totalGrams)} {t('lab.gramSymbol')}</td>}<td>{number(flavor.totalGrams)} {t('lab.gramSymbol')}</td></tr>
        {sensoryDimensions.map(dimension => <tr key={dimension}><th scope="row">{t(`analysis.dimensions.${dimension}`)}</th>{view === 'compare' && <td>{number(analysis.flavor.sensory[dimension].score)}</td>}<td>{number(flavor.sensory[dimension].score)}<small>{t('analysis.knownCoverage', { value: new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent', maximumFractionDigits: 0 }).format(flavor.sensory[dimension].coverage.known) })}</small></td></tr>)}
        {nutrition.nutrients.map((nutrient, index) => <tr key={nutrient.nutrient}><th scope="row">{t(`analysis.nutrition.nutrients.${nutrient.nutrient}`)}</th>{view === 'compare' && <td>{number(analysis.nutrition.nutrients[index]!.includedSubtotal.recipe)}</td>}<td>{number(nutrient.includedSubtotal.recipe)} {t(`analysis.nutrition.units.${nutrient.unit}`)}<small>{t(`analysis.nutrition.status.${nutrient.status}`)}</small></td></tr>)}
      </tbody></table>
      <h4>{t('analysis.allergens')}</h4><p className="analysis-allergen-warning">{t('analysis.allergenWarning')}</p>
      {flavor.allergens.ingredientEvidence.map(evidence => <p key={`${evidence.key}:${evidence.allergen}`}>{t(evidence.status === 'conflicting_label' ? 'analysis.conflictingIngredientAllergen' : 'analysis.transcribedIngredientAllergen', { ingredient: ingredientName(evidence.key), allergen: evidence.allergen })}</p>)}
      <p>{t('analysis.contains')}: {flavor.allergens.contains.join(t('analysis.joiner')) || t('analysis.noDeclarations')}</p><p>{t('analysis.mayContain')}: {flavor.allergens.mayContain.join(t('analysis.joiner')) || t('analysis.noDeclarations')}</p>
      <p>{t('analysis.unavailableFor')}: {flavor.allergens.unknown.map(ingredientName).join(t('analysis.joiner')) || t('analysis.noneMissing')}</p>
      <h4>{t('analysis.costLabel')}</h4><p>{flavor.cost.total ? <bdi dir="ltr">{flavor.cost.total.currency} {flavor.cost.total.amount}</bdi> : t(`analysis.costStatus.${flavor.cost.status}`)}</p>
      {flavor.cost.items.length > 0 && <p className="analysis-note">{t('analysis.userPriceStatus')}</p>}
      {!flavor.cost.total && flavor.cost.subtotals.map(subtotal => <p key={subtotal.currency}>{t('analysis.knownSubtotal')}: <bdi dir="ltr">{subtotal.currency} {subtotal.amount}</bdi></p>)}
      {flavor.cost.missing.length > 0 && <p>{t('analysis.missingPrices')}: {flavor.cost.missing.map(ingredientName).join(t('analysis.joiner'))}</p>}
      <p className="analysis-note">{t('analysis.nutrition.provenanceNote')}</p>    <div className="assistant-proposal-actions"><button type="button" onClick={()=>setView(null)}>{t('development.keepCurrent')}</button><button type="button" onClick={()=>document.getElementById('assistant-message')?.focus()}>{t('development.continueChat')}</button></div>
    </div>;
  if(optimized&&kept)return <p className="smart-kept" role="status">{t('assistant.smart.kept')}</p>;
  if(optimized)return <article className="assistant-proposal assistant-optimized-proposal" data-testid="recipe-proposal" data-proposal-id={validated.id}><span className="assistant-badge">{t('assistant.untested')}</span><h3>{validated.name}</h3><p>{validated.description}</p>{validated.reasoning&&<p>{validated.reasoning}</p>}<p>{t(validated.operation==='additive'?'development.additiveNote':'development.newBatchNote')}</p><strong>{t('assistant.recipeTotal', { amount: number(flavor.totalGrams), count: effective.length })}</strong><RecipeComparison entries={effective} goal={goal} optimized/><button type="button" className="smart-preview" aria-expanded={view==='preview'} onClick={()=>setView(view==='preview'?null:'preview')}>{t('assistant.preview')}</button>{view&&<button type="button" className="smart-preview" aria-expanded={view==='compare'} onClick={()=>setView(view==='compare'?'preview':'compare')}>{t('assistant.compare')}</button>}{detailMarkup}<div className="smart-result-actions"><button type="button" disabled={busy} onClick={()=>onApply(validated)}>{t('assistant.smart.apply')}</button><button type="button" onClick={()=>setKept(true)}>{t('development.keepCurrent')}</button></div></article>;
  return <article className="assistant-proposal" data-testid="recipe-proposal" data-proposal-id={validated.id}>
    <span className="assistant-badge">{t('assistant.untested')}</span><h3>{validated.name}</h3><p>{validated.description}</p><p>{t(validated.operation==='additive'?'development.additiveNote':'development.newBatchNote')}</p>
    <strong>{t('assistant.recipeTotal', { amount: number(flavor.totalGrams), count: effective.length })}</strong>
    <div className="assistant-recipe-ingredients">      <h4>{t('lab.selectedIngredients')}</h4>
      {validated.operation==='additive'&&<p>{t('development.additionalWeight')}: {number(validated.totalGrams)} {t('lab.gramSymbol')}</p>}
      <ul>{validated.entries.map(entry => <li key={ingredientKey(entry)}>{context.ingredients.find(i=>i.key===ingredientKey(entry))&&<span className="proposal-thumb"><IngredientVisual ingredient={context.ingredients.find(i=>i.key===ingredientKey(entry))!}/></span>}{ingredientName(ingredientKey(entry))}<bdi>{number(entry.grams)} {t('lab.gramSymbol')}</bdi></li>)}</ul>
</div>
    <div className="assistant-recipe-summary"><span>{t('analysis.dimensions.creaminess')}<b>{number(flavor.sensory.creaminess.score)} / 10</b></span><span>{t('analysis.dimensions.heat')}<b>{number(flavor.sensory.heat.score)} / 10</b></span><span className="assistant-recipe-cost">{t('analysis.costLabel')}<b>{flavor.cost.total?<bdi dir="ltr">{flavor.cost.total.currency} {flavor.cost.total.amount}</bdi>:t(`analysis.costStatus.${flavor.cost.status}`)}</b></span></div>
    <div className="assistant-proposal-actions">
      <button type="button" aria-expanded={view === 'preview'} aria-controls={`${id}-detail`} onClick={() => setView(view === 'preview' ? null : 'preview')}>{t('assistant.preview')}</button>
      <button type="button" aria-label={t(validated.operation==='additive'?'development.applyImprovement':'assistant.apply')} disabled={busy} onClick={() => onApply(validated)}>{t(validated.operation==='additive'?'development.applyImprovement':'development.prepareNewRecipe')}</button>
      <button type="button" aria-expanded={view === 'compare'} aria-controls={`${id}-detail`} onClick={() => setView(view === 'compare' ? null : 'compare')}>{t('assistant.compare')}</button>
    </div>

    {detailMarkup}
  </article>;
}
