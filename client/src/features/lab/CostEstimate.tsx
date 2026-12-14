import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ingredientKey, ingredientPercentages } from '@saucelab/shared';
import { Coins, Info, WandSparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useMixture } from './mixtureContext';
import { useLabAnalysis } from './analysisContext';
import { useIngredientName } from './ingredientName';
import { IngredientVisual } from './IngredientVisual';
import { containDialogFocus } from '../assistant/dialogKeyboard';
import { packageGrams, purchaseAmount, quoteFromInput, servingCost, servingCurrencies, type PackageInput, type ServingCurrency } from './servingCost';
import '../../styles/cost-calculator.css';

function CostDialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation(); const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = ref.current; node?.showModal();
    return () => { node?.close(); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={ref} className="lab-cost-dialog premium-cost" onKeyDown={containDialogFocus} aria-labelledby="lab-cost-title" aria-describedby="cost-subtitle" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <header><span className="cost-header-icon"><Coins size={24} aria-hidden="true" /></span><div><h2 id="lab-cost-title">{t('costCalculator.title')}</h2><p id="cost-subtitle">{t('costCalculator.subtitle')}</p></div><button type="button" autoFocus onClick={onClose} aria-label={t('lab.final.closeCost')}><X size={20} aria-hidden="true" /></button></header>
    {children}
  </dialog>;
}
function ServingCup() {
  return <svg viewBox="0 0 100 90" className="serving-cup" aria-hidden="true"><ellipse cx="50" cy="78" rx="33" ry="5" fill="#000" opacity=".25"/><path d="M16 28 26 69Q50 83 74 69L84 28" fill="#d4d7c0" fillOpacity=".18" stroke="#c6c5a4" strokeWidth="1.5"/><path d="M22 37 30 65Q50 76 70 65L78 37Z" fill="#b98951"/><ellipse cx="50" cy="37" rx="28" ry="9" fill="#d7ac6a"/><ellipse cx="50" cy="28" rx="35" ry="11" fill="#c9d4bf" fillOpacity=".12" stroke="#e3ddbc" strokeWidth="1.5"/><path d="M29 47 33 62" stroke="#fff" opacity=".3" strokeWidth="3" strokeLinecap="round"/></svg>;
}
export function CostEstimate() {
  const { t, i18n } = useTranslation(), context = useMixture(), analysis = useLabAnalysis(), name = useIngredientName();
  const [, setParams] = useSearchParams();
  const [open, setOpen] = useState(false), [selectedCurrency, setCurrency] = useState<ServingCurrency | null>(null), [pendingCurrency, setPendingCurrency] = useState<ServingCurrency | null>(null);
  const [inputs, setInputs] = useState<Record<string, PackageInput>>({});
  const [serving, setServing] = useState('20'), [packaging, setPackaging] = useState('');
  const entries = context.history.present.entries;
  const existingCurrencies = [...new Set(analysis.prices.map(price => price.currency))];
  const currency = selectedCurrency ?? (existingCurrencies.length === 1 && servingCurrencies.includes(existingCurrencies[0] as ServingCurrency) ? existingCurrencies[0] as ServingCurrency : 'TRY');
  const result = useMemo(() => servingCost(entries, analysis.prices, currency, serving, packaging), [entries, analysis.prices, currency, serving, packaging]);
  const percent = ingredientPercentages(entries);
  const number = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 }).format(value);
  const money = (value: string) => { const [whole, fraction='00']=value.split('.'); return new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'currency', currency, currencyDisplay:'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 2 }).formatToParts(BigInt(whole!)).map(part=>part.type==='fraction'?new Intl.NumberFormat(i18n.resolvedLanguage,{minimumIntegerDigits:2,useGrouping:false}).format(Number(fraction)):part.value).join(''); };
  const incompatible = analysis.prices.filter(price => price.currency !== currency);
  const inputFor = (key: string): PackageInput => { const price = analysis.prices.find(item => ingredientKey(item) === key); return inputs[key] ?? { price: price?.currency === currency ? price.packagePrice : '', weight: price ? String(price.packageGrams) : '', unit: 'g' }; };
  function update(entry: typeof entries[number], input: PackageInput) {
    setCurrency(currency);
    setInputs(previous => ({ ...previous, [ingredientKey(entry)]: input }));
    const quote = quoteFromInput(entry, input, currency);
    analysis.setPrices(previous => [...previous.filter(price => ingredientKey(price) !== ingredientKey(entry)), ...(quote ? [quote] : [])]);
  }
  function chooseCurrency(next: ServingCurrency) {
    if (next === currency) return;
    if (analysis.prices.some(price => price.currency !== next) || Object.values(inputs).some(input => input.price.trim()) || packaging.trim()) setPendingCurrency(next);
    else setCurrency(next);
  }
  function confirmCurrency() {
    if (!pendingCurrency) return;
    const next = pendingCurrency;
    setInputs(previous => Object.fromEntries(Object.entries(previous).map(([key, input]) => { const quote = analysis.prices.find(price => ingredientKey(price) === key && price.currency === next); return [key, { ...input, price: quote?.packagePrice ?? '' }]; })));
    analysis.setPrices(previous => previous.filter(price => price.currency === next));
    setPackaging(''); setCurrency(next); setPendingCurrency(null);
  }
  function optimize() {
    if (!result.servingGrams) return;
    analysis.setCostOptimization(previous => ({ id: (previous?.id ?? 0) + 1, serving: String(result.servingGrams), currency }));
    setOpen(false);
    setParams(previous => { const next = new URLSearchParams(previous); next.set('assistant', 'chat'); next.delete('optimize'); return next; }, { replace: true });
  }
  const status = !entries.length ? t('costCalculator.emptyResult') : result.missing ? t('costCalculator.completePrices', { count: result.missing }) : t('costCalculator.checkInputs');
  return <>
    <button className="lab-action-cost" type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"><Coins size={29} aria-hidden="true" /><span className="toolbar-cost-copy"><span>{t('lab.actions.cost')}</span><strong>{result.ready ? <><bdi>{money(result.total)}</bdi><small> / {number(result.servingGrams!)}{t('lab.gramSymbol')}</small></> : t(!entries.length || result.missing === entries.length ? 'costCalculator.calculate' : result.missing ? 'costCalculator.incomplete' : 'costCalculator.checkInputs')}</strong>{result.ready && packaging.trim() && <small>{t('costCalculator.includesCup')}</small>}</span><Info size={15} aria-hidden="true" /></button>
    {open && <CostDialog onClose={() => { setOpen(false); setPendingCurrency(null); }}>
      <div className="cost-mixture-summary"><span><i aria-hidden="true" />{t('costCalculator.currentMixture')}</span><strong>{number(analysis.flavor.totalGrams)} {t('lab.gramSymbol')}<span> · </span>{t('costCalculator.ingredientCount', { count: entries.length })}</strong></div>
      <section className="cost-currency"><h3>{t('costCalculator.currency')}</h3><div role="group" aria-label={t('costCalculator.currency')}>{servingCurrencies.map(code => <button type="button" key={code} aria-pressed={currency === code} onClick={() => chooseCurrency(code)} disabled={pendingCurrency !== null}><bdi>{code === 'TRY' ? '₺' : code === 'ILS' ? '₪' : '$'}</bdi><span>{code}</span></button>)}</div><p>{t('costCalculator.noConversion')}</p></section>
      {pendingCurrency && <section className="cost-currency-confirm" role="alert" aria-label={t('costCalculator.changeCurrency')}><strong>{t('costCalculator.changeCurrency')}</strong><p>{t('costCalculator.currencyWarning', { currency: pendingCurrency })}</p><div><button type="button" onClick={() => setPendingCurrency(null)}>{t('lab.cancel')}</button><button type="button" onClick={confirmCurrency}>{t('costCalculator.clearConfirm')}</button></div></section>}
      {incompatible.length > 0 && <p className="cost-legacy-note" role="note">{t('costCalculator.legacy', { currencies: [...new Set(incompatible.map(price => price.currency))].join(', ') })}</p>}
      <fieldset disabled={pendingCurrency !== null} inert={pendingCurrency !== null} className="cost-fields">
        <section className="cost-ingredients" aria-labelledby="cost-ingredients-title"><div className="cost-section-heading"><h3 id="cost-ingredients-title">{t('costCalculator.ingredients')}</h3><span>{t('costCalculator.autoUpdate')}</span></div>
          {!entries.length && <p className="cost-empty">{t('costCalculator.empty')}</p>}
          {entries.map(entry => { const key = ingredientKey(entry), ingredient = context.ingredients.find(item => item.key === key), input = inputFor(key), valid = quoteFromInput(entry, input, currency); return <article className={`cost-ingredient ${valid ? '' : 'is-missing'}`} key={key} data-cost-ingredient={key}><div className="cost-ingredient-heading"><span className="cost-thumbnail">{ingredient && <IngredientVisual ingredient={ingredient} />}</span><div><h4>{ingredient ? name(ingredient) : t('analysis.unknownIngredient')}</h4><p><bdi>{number(entry.grams)} {t('lab.gramSymbol')}</bdi><span> · </span><bdi>{number(percent.find(item => item.key === key)?.percent ?? 0)}%</bdi></p></div>{!valid && <small>{t('costCalculator.priceNeeded')}</small>}</div><div className="cost-ingredient-fields"><label>{t('costCalculator.packagePrice')}<span className="cost-money-input"><input aria-label={`${ingredient ? name(ingredient) : key} — ${t('costCalculator.packagePrice')}`} inputMode="decimal" dir="ltr" maxLength={16} value={input.price} aria-invalid={purchaseAmount(input.price) === null} onChange={event => update(entry, { ...input, price: event.target.value })} /><bdi>{currency}</bdi></span></label><label>{t('costCalculator.packageWeight')}<span className="cost-weight-input"><input aria-label={`${ingredient ? name(ingredient) : key} — ${t('costCalculator.packageWeight')}`} inputMode="decimal" dir="ltr" maxLength={16} value={input.weight} aria-invalid={packageGrams(input.weight, input.unit) === null} onChange={event => update(entry, { ...input, weight: event.target.value })} /><select aria-label={`${ingredient ? name(ingredient) : key} — ${t('costCalculator.weightUnit')}`} value={input.unit} onChange={event => update(entry, { ...input, unit: event.target.value as 'g' | 'kg' })}><option value="g">{t('lab.gramSymbol')}</option><option value="kg">{t('costCalculator.kg')}</option></select></span></label></div></article>; })}
        </section>
        <section className="cost-serving"><ServingCup /><div><h3>{t('costCalculator.servingQuestion')}</h3><label className="cost-serving-input"><span className="sr-only">{t('costCalculator.servingWeight')}</span><input aria-label={t('costCalculator.servingWeight')} inputMode="decimal" dir="ltr" maxLength={13} value={serving} aria-invalid={result.servingGrams === null} onChange={event => setServing(event.target.value)} /><span>{t('lab.gramSymbol')}</span></label><div className="cost-serving-presets">{[20, 30, 50, 100].map(value => <button type="button" key={value} aria-pressed={result.servingGrams === value} onClick={() => setServing(String(value))}>{number(value)}{t('lab.gramSymbol')}</button>)}</div>{result.servingGrams === null && <p className="cost-invalid">{t('costCalculator.invalidWeight')}</p>}</div></section>
        <section className="cost-packaging"><label>{t('costCalculator.packaging')}<span className="cost-money-input"><input aria-label={t('costCalculator.packaging')} inputMode="decimal" dir="ltr" maxLength={16} value={packaging} aria-invalid={!result.validPackaging} onChange={event => setPackaging(event.target.value)} /><bdi>{currency}</bdi></span></label><p>{!result.validPackaging ? t('costCalculator.invalidPrice') : packaging.trim() ? t('costCalculator.packagingIncluded') : t('costCalculator.packagingExcluded')}</p></section>
      </fieldset>
      <section className="cost-results" aria-label={t('costCalculator.results')} aria-live="polite" aria-atomic="true"><p className="cost-result-title">{t('costCalculator.totalCup')}</p><strong className={result.ready ? 'cost-primary-value' : 'cost-incomplete'} data-testid="cup-cost">{result.ready ? <bdi>{money(result.total)}</bdi> : status}</strong>{result.ready && <><p>{t('costCalculator.servingCaption', { grams: number(result.servingGrams!) })}</p><div className="cost-breakdown"><span>{t('costCalculator.sauceCost')}<bdi data-testid="sauce-serving-cost">{money(result.sauce)}</bdi></span><span>{t('costCalculator.packagingLabel')}<bdi>{result.packagingAmount !== null ? money(result.packagingAmount) : t('costCalculator.notIncluded')}</bdi></span></div><div className="cost-secondary"><div><span>{t('costCalculator.per100')}</span><strong data-testid="cost-per100"><bdi>{money(result.per100)}</bdi></strong></div><div><span>{t('costCalculator.perKg')}</span><strong data-testid="cost-perkg"><bdi>{money(result.perKg)}</bdi></strong></div></div><small>{t('costCalculator.ingredientsOnly')}</small></>}{entries.length > 0 && !result.ready && <p>{t(result.missing ? 'costCalculator.missingHint' : 'costCalculator.invalidHint')}</p>}</section>
      <button type="button" className="cost-optimize" onClick={optimize} disabled={!entries.length || !result.servingGrams || pendingCurrency !== null}><WandSparkles size={18} aria-hidden="true" />{t('costCalculator.optimize')}</button><p className="cost-privacy-note">{t('costCalculator.privacy')}</p>
    </CostDialog>}
  </>;
}
