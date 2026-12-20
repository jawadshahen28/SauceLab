import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { PublicExperiment } from '@saucelab/shared';
import { useAuth } from '../auth/authContext';
import { useMixture } from '../lab/mixtureContext';
import { useIngredientName } from '../lab/ingredientName';
import * as api from '../../services/experiments';
import { ExperimentsV2Visual } from './ExperimentsV2Visual';
import { experimentPresentation } from './presentation';
export function ExperimentsWorkspace() { const { t, i18n } = useTranslation(), auth = useAuth(), mixture = useMixture(), name = useIngredientName(), navigate = useNavigate(); const [records, setRecords] = useState<PublicExperiment[]>([]), [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading'), [attempt, setAttempt] = useState(0), [admin, setAdmin] = useState(false); useEffect(() => { const c = new AbortController(); void api.listExperiments(c.signal).then(rows => { if (!c.signal.aborted) {
    setRecords(rows);
    setStatus('ready');
} }).catch(() => { if (!c.signal.aborted)
    setStatus('error'); }); return () => c.abort(); }, [attempt]); useEffect(() => { let live = true; if (auth.user)
    void api.experimentAccess().then(v => { if (live)
        setAdmin(v.admin); }).catch(() => { if (live)
        setAdmin(false); }); return () => { live = false; }; }, [auth.user]); const tr = (key: string) => t(`experiments.${key}` as 'experiments.library'); const experiments = records.map(record => experimentPresentation(record, i18n.resolvedLanguage ?? 'en', tr, (id, source) => { const ingredient = mixture.ingredients.find(i => i.id === id && i.sourceType === source); return ingredient ? name(ingredient) : id; })); return <>{status !== 'ready' && <aside className="sx-status" role={status === 'error' ? 'alert' : 'status'}>{tr(status === 'error' ? 'error' : 'loading')}{status === 'error' && <button onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }}>{tr('retry')}</button>}</aside>}<ExperimentsV2Visual status={status} experiments={experiments} t={tr} locale={i18n.resolvedLanguage ?? 'en'} onLoad={id => void navigate('/lab?experiment=' + id)} {...(admin ? { onManage: () => void navigate('/admin/experiments') } : {})}/></>; }
