import { memo, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CostEstimate } from './CostEstimate';
import { useTranslation } from 'react-i18next';
import { BrainCircuit, ChevronDown, ShieldCheck } from 'lucide-react';
import { sensoryDimensions, type AnalysisResult, type NutritionAmount, type NutritionNutrientResult } from '@saucelab/shared';
import { useMixture } from './mixtureContext';
import { useIngredientName } from './ingredientName';
import { useLabAnalysis, nutritionScale } from './analysisContext';

function Radar({ result }: { result: AnalysisResult }) {
  const { t } = useTranslation(); const id = useId();
  const point = (index: number, radius: number) => ({ x: 150 + Math.sin(index * Math.PI / 3) * radius, y: 119 - Math.cos(index * Math.PI / 3) * radius });
  const polygon = (radius: number) => sensoryDimensions.map((_, index) => { const p = point(index, radius); return `${p.x},${p.y}`; }).join(' ');
  if (!sensoryDimensions.every((dimension) => result.sensory[dimension].score !== null && result.sensory[dimension].coverage.known === 1)) return <p className="analysis-note" data-testid="radar-incomplete">{t('analysis.incompleteChart')}</p>;
  return <svg viewBox="0 0 300 240" className="flavor-radar" role="img" aria-labelledby={`${id}-title ${id}-desc`} data-testid="flavor-radar">
    <title id={`${id}-title`}>{t('analysis.radarTitle')}</title><desc id={`${id}-desc`}>{t('analysis.radarDescription')}</desc>
    {[.25, .5, .75, 1].map((fraction) => <polygon key={fraction} points={polygon(70 * fraction)} fill="none" stroke="currentColor" opacity=".2" />)}
    {sensoryDimensions.map((dimension, index) => { const axis = point(index, 70), label = point(index, 99); return <g key={dimension}><line x1="150" y1="119" x2={axis.x} y2={axis.y} stroke="currentColor" opacity=".2" /><text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle">{t(`analysis.dimensions.${dimension}`)}</text></g>; })}
    <polygon points={sensoryDimensions.map((dimension, index) => { const p = point(index, result.sensory[dimension].score! * 7); return `${p.x},${p.y}`; }).join(' ')} fill="#dfad5b" fillOpacity=".19" stroke="#efbb6e" strokeWidth="1.6" />
    {sensoryDimensions.map((dimension, index) => { const p = point(index, result.sensory[dimension].score! * 7); return <circle key={dimension} cx={p.x} cy={p.y} r="2.5" fill="#efbb6e" />; })}
  </svg>;
}

function NutritionAnalysis({ entries, ingredientName }: { entries: readonly { ingredientId: string; sourceType: 'progress-product' | 'supporting-ingredient'; grams: number }[]; ingredientName: (key: string) => string }) {
  const { t, i18n } = useTranslation();
  const { servingInput, setServingInput, batchInput, setBatchInput, mode, setMode, nutrition: result } = useLabAnalysis();
  const serving = nutritionScale(servingInput), batch = nutritionScale(batchInput);
  const number = (value: number | null, digits = 2) => value === null
    ? t('analysis.nutrition.unknownValue')
    : new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: digits }).format(value);
  const percent = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent', maximumFractionDigits: 0 }).format(value);
  const cells = (amount: NutritionAmount, nutrient: NutritionNutrientResult, key: keyof NutritionAmount) => {
    const labelValue = nutrient.labelSubtotal[key];
    const estimateValue = nutrient.demoEstimateSubtotal[key];
    return <>
      <strong>{number(amount[key])} {amount[key] === null ? '' : t(`analysis.nutrition.units.${nutrient.unit}`)}</strong>
      {labelValue !== null && mode === 'include-demo-estimates' && <small>{t('analysis.nutrition.labelBreakdown', { amount: number(labelValue), unit: t(`analysis.nutrition.units.${nutrient.unit}`) })}</small>}
      {estimateValue !== null && <small>{t(mode === 'include-demo-estimates' ? 'analysis.nutrition.estimateIncluded' : 'analysis.nutrition.estimateExcluded', { amount: number(estimateValue), unit: t(`analysis.nutrition.units.${nutrient.unit}`) })}</small>}
    </>;
  };
  return <details className="analysis-nutrition" data-testid="nutrition-analysis">
    <summary>{t('analysis.nutrition.title')}</summary>
    <p className="analysis-note">{t('analysis.nutrition.provenanceNote')}</p>
    <label className="nutrition-demo-toggle">
      <input type="checkbox" checked={mode === 'include-demo-estimates'} onChange={(event) => setMode(event.target.checked ? 'include-demo-estimates' : 'label-only')} />
      <span>{t('analysis.nutrition.includeEstimates')}</span>
    </label>
    {mode === 'include-demo-estimates' && <p className="analysis-note nutrition-demo-warning">{t('analysis.nutrition.demoWarning')}</p>}
    <div className="nutrition-scale-inputs">
      <label>{t('analysis.nutrition.serving')}<input type="text" inputMode="decimal" dir="ltr" value={servingInput} aria-invalid={!serving.valid} onChange={(event) => setServingInput(event.target.value)} /></label>
      <label>{t('analysis.nutrition.batch')}<input type="text" inputMode="decimal" dir="ltr" value={batchInput} aria-invalid={!batch.valid} onChange={(event) => setBatchInput(event.target.value)} /></label>
    </div>
    {(!serving.valid || !batch.valid) && <p role="alert" className="analysis-note">{t('analysis.nutrition.invalidScale')}</p>}
    {!entries.length ? <p className="analysis-empty">{t('analysis.nutrition.empty')}</p> : <div className="nutrition-table-wrap">
      <table className="nutrition-table">
        <caption>{t('analysis.nutrition.caption')}</caption>
        <thead><tr>
          <th scope="col">{t('analysis.nutrition.nutrient')}</th>
          <th scope="col">{t('analysis.nutrition.recipe')}</th>
          <th scope="col">{t('analysis.nutrition.per100g')}</th>
          <th scope="col">{t('analysis.nutrition.perServing', { amount: number(serving.value) })}</th>
          <th scope="col">{t('analysis.nutrition.batchAmount', { amount: number(batch.value) })}</th>
        </tr></thead>
        <tbody>{result.nutrients.map((nutrient) => {
          const shown = mode === 'include-demo-estimates' ? nutrient.includedSubtotal : nutrient.labelSubtotal;
          return <tr key={nutrient.nutrient} data-testid={`nutrition-row-${nutrient.nutrient}`} data-nutrition-status={nutrient.status}>
            <th scope="row">{t(`analysis.nutrition.nutrients.${nutrient.nutrient}`)}<small>{t(`analysis.nutrition.status.${nutrient.status}`)}</small></th>
            <td>{cells(shown, nutrient, 'recipe')}</td>
            <td>{cells(shown, nutrient, 'per100g')}</td>
            <td>{cells(shown, nutrient, 'serving')}</td>
            <td>{cells(shown, nutrient, 'batch')}</td>
          </tr>;
        })}</tbody>
      </table>
      <div className="nutrition-coverage"><h4>{t('analysis.nutrition.coverageTitle')}</h4>
        {result.nutrients.map((nutrient) => <p key={nutrient.nutrient}>
          <strong>{t(`analysis.nutrition.nutrients.${nutrient.nutrient}`)}</strong>{' '}
          {t('analysis.nutrition.coverage', {
            label: percent(nutrient.coverage.label),
            estimate: percent(nutrient.coverage.demoEstimate),
            unknown: percent(nutrient.coverage.unknown),
            review: percent(nutrient.coverage.requiresReview)
          })}
          {nutrient.missing.length > 0 && <> · {t('analysis.nutrition.missing', { ingredients: nutrient.missing.map(ingredientName).join(t('analysis.joiner')) })}</>}
          {nutrient.requiresReview.length > 0 && <> · {t('analysis.nutrition.reviewExcluded', { ingredients: nutrient.requiresReview.map((item) => ingredientName(item.key)).join(t('analysis.joiner')) })}</>}
        </p>)}
      </div>
    </div>}
  </details>;
}

export const FlavorAnalysis = memo(function FlavorAnalysis({ pairings, helper, costHost }: { pairings: ReactNode; helper: ReactNode; costHost: HTMLElement | null }) {
  const { t, i18n } = useTranslation(); const context = useMixture(); const name = useIngredientName();
  const entries = context.history.present.entries;
  const { flavor: result } = useLabAnalysis();
  const number = (value: number, digits = 1) => new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: digits }).format(value);
  const percent = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'percent', maximumFractionDigits: 0 }).format(value);
  const ingredientName = (key: string) => { const ingredient = context.ingredients.find((item) => item.key === key); return ingredient ? name(ingredient) : t('analysis.unknownIngredient'); };
  const notes = result.dominantNotes.map((dimension) => t(`analysis.dimensions.${dimension}`)).join(t('analysis.joiner'));
  const summary = notes ? t('analysis.dominantSummary', { notes }) : t('analysis.noDominant');
  const signature = JSON.stringify({ total: result.totalGrams, scores: sensoryDimensions.map((dimension) => result.sensory[dimension].score), color: result.color.color, heat: result.heat.category });
  return <section className="flavor-analysis" aria-labelledby="flavor-analysis-title" data-testid="flavor-analysis" data-analysis-signature={signature} data-analysis-status={result.status}>
    <div className="analysis-heading"><BrainCircuit size={38} aria-hidden="true" /><div><h2 id="flavor-analysis-title">{t('lab.final.liveAnalysis')}</h2><p>{t('lab.final.intelligence')}</p></div></div>
    {!entries.length && <p className="analysis-empty">{t('analysis.empty')}</p>}<>
      {entries.length > 0 && <p className="analysis-status">{t(`analysis.status.${result.status}`)}</p>}
      {entries.length > 0 && <p className="analysis-summary" role="status" aria-live="polite" aria-atomic="true">{summary}</p>}
      {sensoryDimensions.some((dimension) => result.sensory[dimension].coverage.unknown > 0) && <p className="analysis-note">{t('analysis.incompleteSummary')}</p>}
      <div className="sensory-bars" aria-label={t('analysis.sensoryBars')}>{(['sweetness', 'sourness', 'saltiness', 'creaminess', 'heat', 'smokiness'] as const).map((dimension) => {
        const output = result.sensory[dimension], label = t(`analysis.dimensions.${dimension}`);
        return <div className="sensory-row" key={dimension} data-sensory={dimension}><div><span>{label}</span><strong>{output.score === null ? t('analysis.unknown') : <><bdi dir="ltr">{number(output.score)} <small>/ 10</small></bdi>{output.coverage.known < 1 ? ` · ${t('analysis.limited')}` : ''}</>}</strong></div>
          {output.score !== null ? <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={10} aria-valuenow={output.score} aria-valuetext={t('analysis.scoreDescription', { value: number(output.score), coverage: percent(output.coverage.known) })} className="sensory-track"><span style={{ width: `${output.score * 10}%` }} /></div> : <div className="sensory-track" aria-hidden="true" />}
          <details className="sensory-detail"><summary>{t('lab.final.coverage')}</summary><p>{output.category ? t(`analysis.intensity.${output.category}`) : t('analysis.limited')} · {t('analysis.knownCoverage', { value: percent(output.coverage.known) })}{output.interval && <> · {t('analysis.rangeLabel')} <bdi dir="ltr">{number(output.interval[0])}–{number(output.interval[1])}</bdi></>}</p></details>
        </div>;
      })}</div>

      {pairings}
      <details className="analysis-allergens"><summary><ShieldCheck size={17} aria-hidden="true" />{t('analysis.allergens')}</summary><p className="analysis-note">{t('analysis.allergenWarning')}</p>
          {result.allergens.ingredientEvidence.map((evidence) => <p className="analysis-ingredient-evidence" key={`${evidence.key}:${evidence.allergen}`} data-allergen-evidence={evidence.status}>{t(evidence.status === 'conflicting_label' ? 'analysis.conflictingIngredientAllergen' : 'analysis.transcribedIngredientAllergen', { ingredient: ingredientName(evidence.key), allergen: evidence.allergen })}</p>)}
          <p>{t('analysis.contains')}: {result.allergens.contains.length ? result.allergens.contains.join(t('analysis.joiner')) : t('analysis.noDeclarations')}</p>
          <p>{t('analysis.mayContain')}: {result.allergens.mayContain.length ? result.allergens.mayContain.join(t('analysis.joiner')) : t('analysis.noDeclarations')}</p>
          <p>{t('analysis.unavailableFor')}: {result.allergens.unknown.map(ingredientName).join(t('analysis.joiner')) || t('analysis.noneMissing')}</p><p className="analysis-note">{t('analysis.allergenSafety')}</p>
        </details>
      <p className="analysis-allergen-warning" role="note">{t('analysis.allergenWarning')}</p>
      <details className="analysis-details"><summary>{t('analysis.details')}<ChevronDown size={14} aria-hidden="true" /></summary>
        <p className="analysis-note">{t('analysis.provisionalNote')}</p>

      <div className="analysis-glance"><span>{t('analysis.heatLabel')}<strong>{result.heat.category ? t(`analysis.heat.${result.heat.category}`) : t('analysis.unknown')}{result.heat.limited && result.heat.category ? ` · ${t('analysis.limited')}` : ''}</strong></span><span>{t('analysis.colorLabel')}<strong><i className="analysis-swatch" style={{ backgroundColor: result.color.color ?? 'transparent' }} aria-hidden="true" /><bdi dir="ltr">{result.color.color ?? t('analysis.unknown')}</bdi></strong></span></div>
        <Radar result={result} />
        <p className="analysis-note">{t('analysis.heatNote')}{result.heat.characters.length ? ` ${t('analysis.pungencyNotes', { notes: result.heat.characters.map((character) => t(`analysis.characters.${character}`)).join(t('analysis.joiner')) })}` : ''}</p>
        <dl className="analysis-facts"><div><dt>{t('analysis.textureLabel')}</dt><dd>{t(`analysis.texture.${result.texture.description}`)}</dd></div></dl>
        <details className="analysis-sources"><summary>{t('analysis.sources')}</summary>
          <p className="analysis-note">{t('analysis.coverageExplanation')}</p>
          {sensoryDimensions.map((dimension) => { const output = result.sensory[dimension]; return <div className="coverage-row" key={dimension}><h4>{t(`analysis.dimensions.${dimension}`)}</h4><p>{t('analysis.coverageBreakdown', { verified: percent(output.coverage.verifiedLabel), experimental: percent(output.coverage.experimental), heuristic: percent(output.coverage.heuristic), unknown: percent(output.coverage.unknown) })}</p>{output.missing.length > 0 && <p>{t('analysis.unavailableFor')}: {output.missing.map(ingredientName).join(t('analysis.joiner'))}</p>}</div>; })}
          <p className="analysis-note">{t('analysis.intervalExplanation')}</p><p className="analysis-note">{t('analysis.methodology')}</p><p className="analysis-note">{t('analysis.spiceMethod')}</p>
          <p className="analysis-note">{t('analysis.colorTextureNote')}</p><p className="analysis-note">{t('analysis.modelVersion')}: <bdi dir="ltr">{result.modelVersion} / {result.profileVersion}</bdi></p>
        </details>

      </details>
    </>
    <NutritionAnalysis entries={entries} ingredientName={ingredientName} />
    {helper}
    {costHost && createPortal(<CostEstimate />, costHost)}
  </section>;
});
