import { useState } from 'react';
import { Check, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { mixingStatus, type MixtureDraft } from '@saucelab/shared';
import type { MixingMode } from './mixing';
import type { useMixing } from './useMixing';

export function MixingControls({ draft, mixing, pouring, ready, dryOnly, onStart }: {
  draft: MixtureDraft; mixing: ReturnType<typeof useMixing>; pouring: boolean; ready: boolean; dryOnly: boolean; onStart: (mode: MixingMode) => void;
}) {
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState<MixingMode>('automatic');
  const status = mixingStatus(draft), active = mixing.active;
  const percent = Math.round((mixing.frame?.progress ?? 0) * 100);
  const formatted = new Intl.NumberFormat(i18n.resolvedLanguage).format(percent);
  const hint = status === 'empty' ? 'empty' : draft.entries.length < 2 ? 'single' : status === 'mixed' ? 'mixed' : status === 'needs-remixing' ? 'needsRemixing' : 'unmixed';
  return <div className="mixing-controls" data-mixing-status={active ? 'mixing' : status}>
    <div className="mixing-actions">
      <button type="button" className="button button-primary mix-action" disabled={!ready || pouring || active || draft.entries.length < 2 || status === 'mixed'} onClick={() => onStart(mixing.reduced ? 'automatic' : mode)}>
        {status === 'mixed' ? <Check size={16} aria-hidden="true"/> : <RotateCw size={16} aria-hidden="true"/>}{t(active ? 'lab.mix.busy' : status === 'mixed' ? 'lab.mix.mixed' : 'lab.mix.action')}
      </button>
      {!active && <select className="mixing-mode" aria-label={t('lab.mix.mode')} value={mode} disabled={pouring || mixing.reduced} onChange={(event) => setMode(event.target.value as MixingMode)}>
        <option value="automatic">{t('lab.mix.automatic')}</option><option value="manual">{t('lab.mix.manual')}</option>
      </select>}
      {active && <><button type="button" className="lab-text-button" onClick={mixing.finish}>{t('lab.mix.finish')}</button>
        {mixing.frame?.operation.mode === 'manual' && <button type="button" className="lab-text-button" onClick={mixing.automatic}>{t('lab.mix.automatic')}</button>}
        <button type="button" className="lab-text-button" onClick={mixing.cancel}>{t('lab.mix.cancel')}</button></>}
    </div>
    <div className="mixing-status" role="status" aria-live="polite" aria-atomic="true">{active ? t(mixing.frame?.operation.mode === 'manual' ? 'lab.mix.drag' : 'lab.mix.inProgress') : t(`lab.mix.${hint}`)}{dryOnly && draft.entries.length > 0 && <span> {t('lab.mix.dry')}</span>}</div>
    {active && <div className="mix-progress" role="progressbar" aria-label={t('lab.mix.progressLabel')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={t('lab.mix.percent', { amount: formatted })}><span style={{ transform: `scaleX(${percent / 100})` }}/></div>}
  </div>;
}
