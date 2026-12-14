import type { ReactNode } from 'react';
import { Sparkles, Coins, Flame, Droplets, ArrowRight, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
export type SimpleGoal = 'balance' | 'cost' | 'heat' | 'cream';
export function SimpleOptimization({ selected, heat, onGoal, onHeat, custom, onCustom, onSubmit, onBack, disabled, empty, costComplete, sharePrices, onSharePrices, onCost, error, disclosure, children }: {
  selected: SimpleGoal; heat: 'reduceHeat' | 'increaseHeat' | 'balance'; onGoal: (goal: SimpleGoal) => void; onHeat: (goal: 'reduceHeat' | 'increaseHeat' | 'balance') => void;
  custom: string; onCustom: (text: string) => void; onSubmit: () => void; onBack: () => void; disabled: boolean; empty: boolean; costComplete: boolean; sharePrices: boolean; onSharePrices: (value: boolean) => void; onCost: () => void; error: string | null; disclosure: ReactNode; children: ReactNode;
}) {
  const { t } = useTranslation();
  return <section className="assistant-smart-optimize" aria-labelledby="smart-optimize-title">
    <button className="smart-back" type="button" onClick={onBack}><ArrowLeft size={13} className="directional-icon" aria-hidden="true"/>{t('assistant.smart.back')}</button>
    <h3 id="smart-optimize-title">{t('assistant.smart.title')}</h3>
    <div className="smart-goals">{([{ key: 'balance', Icon: Sparkles }, { key: 'cost', Icon: Coins }, { key: 'heat', Icon: Flame }, { key: 'cream', Icon: Droplets }] as const).map(({ key, Icon }) => <button type="button" className={`smart-goal smart-goal-${key}`} key={key} aria-pressed={selected === key} onClick={() => onGoal(key)}><Icon size={26} aria-hidden="true" /><strong>{t(`assistant.smart.goals.${key}.title`)}</strong><small>{t(`assistant.smart.goals.${key}.description`)}</small></button>)}</div>
    {selected === 'heat' && <fieldset className="smart-heat"><legend>{t('assistant.smart.heatTitle')}</legend>{(['reduceHeat', 'increaseHeat', 'balance'] as const).map(goal => <label key={goal}><input type="radio" name="optimization-heat" checked={heat === goal} onChange={() => onHeat(goal)} />{t(`assistant.smart.heat.${goal}`)}</label>)}</fieldset>}
    {selected === 'cost' && <div className="smart-cost-note"><p>{t(costComplete ? 'assistant.smart.costReady' : 'assistant.smart.costMissing')}</p>{!costComplete && <button type="button" onClick={onCost}>{t('costCalculator.title')}<ArrowRight size={14} aria-hidden="true" /></button>}<label className="assistant-purchase-consent"><input type="checkbox" checked={sharePrices} onChange={event => onSharePrices(event.target.checked)} />{t('assistant.sharePurchaseData')}</label><p>{t('assistant.purchasePrivacy')}</p></div>}
    <label className="smart-custom">{t('assistant.smart.customLabel')}<textarea value={custom} onChange={event => onCustom(event.target.value)} maxLength={1000} rows={3} placeholder={t('assistant.smart.customPlaceholder')} /></label>
    <p className="smart-examples">{t('assistant.smart.examples')}</p>
    {empty && <p role="status">{t('development.emptyAction')}</p>}
    {error && <p className="assistant-error" role="alert">{error}</p>}
    {disclosure}
    <button className="smart-submit" type="button" disabled={disabled || empty || selected === 'cost' && (!costComplete || !sharePrices)} onClick={onSubmit}><Sparkles size={18} aria-hidden="true" />{t('assistant.smart.submit')}</button>
    <details className="smart-advanced"><summary>{t('assistant.smart.advanced')}</summary>{children}</details>
  </section>;
}
