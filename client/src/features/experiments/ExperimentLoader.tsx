import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { totalWeight, type PublicExperiment, type RecipeProposal, type MixtureDraft } from '@saucelab/shared';
import { getExperiment } from '../../services/experiments';
import { useMixture } from '../lab/mixtureContext';
import { RecipeDialog } from '../my-lab/RecipeDialog';
export function ExperimentLoader({ locked, onApply }: {
    locked: boolean;
    onApply: (proposal: RecipeProposal, expected: MixtureDraft) => boolean;
}) { const [params, setParams] = useSearchParams(), id = params.get('experiment'), mixture = useMixture(), { t, i18n } = useTranslation(); const [record, setRecord] = useState<PublicExperiment | null>(null), [error, setError] = useState(false); useEffect(() => { if (!id)
    return; const c = new AbortController(); void getExperiment(id, c.signal).then(r => { if (!c.signal.aborted)
    setRecord(r); }).catch(() => { if (!c.signal.aborted)
    setError(true); }); return () => c.abort(); }, [id]); function close() { setRecord(null); setError(false); setParams(p => { const next = new URLSearchParams(p); next.delete('experiment'); return next; }, { replace: true }); } if (!id)
    return null; const lang = i18n.resolvedLanguage === 'ar' ? 'ar' : i18n.resolvedLanguage === 'tr' ? 'tr' : 'en'; return <RecipeDialog title={t('experiments.load')} onClose={close}>{error ? <p role="alert">{t('experiments.error')}</p> : record ? <><h3>{record.title[lang] || record.title.en}</h3><p>{t('myLab.replaceNote')}</p>{record.loadability !== 'ready' ? <p role="alert">{t(`experiments.loadReasons.${record.loadability}`)}</p> : <button disabled={locked || !mixture.ready} onClick={() => { const ok = onApply({ id: record.id, name: (record.title[lang] || record.title.en).slice(0, 120), description: (record.description[lang] || record.description.en).slice(0, 1200), entries: record.entries, totalGrams: totalWeight(record.entries), steps: record.preparation.length ? record.preparation : [t('myLab.untested')], operation: 'new-batch' }, mixture.history.present); if (ok)
    close();
else
    setError(true); }}>{t('experiments.confirmLoad')}</button>}</> : <p role="status">{t('experiments.loading')}</p>}</RecipeDialog>; }
