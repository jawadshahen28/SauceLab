import { PageLoader } from '../../components/PageLoader';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { analyzeMixture, evaluateCandidate, scaleRecipe, ingredientKey, type SavedRecipe } from '@saucelab/shared';
import { useAuth } from '../auth/authContext';
import { useMixture } from '../lab/mixtureContext';
import { useIngredientName } from '../lab/ingredientName';
import { MyLabVisual } from './MyLabVisual';
import { formatFlavorScore } from './formatFlavorScore';
import { RecipeDialog } from './RecipeDialog';
import { RecipeForm } from './RecipeForm';
import * as api from '../../services/recipes';
export function MyLabWorkspace() {
    const { t, i18n } = useTranslation(), auth = useAuth(), context = useMixture(), name = useIngredientName(), navigate = useNavigate();
    const [recipes, setRecipes] = useState<SavedRecipe[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(false), [busy, setBusy] = useState(false), [attempt, setAttempt] = useState(0), [edit, setEdit] = useState<SavedRecipe | null>(null), [remove, setRemove] = useState<SavedRecipe | null>(null), [compare, setCompare] = useState<string[]>([]), [batch, setBatch] = useState<number | null | undefined>(undefined), [selected, setSelected] = useState(''), [kg, setKg] = useState('1'), [activity, setActivity] = useState(false);
    useEffect(() => { if (!auth.user)
        return; const c = new AbortController(); void api.listRecipes(c.signal).then(r => { if (!c.signal.aborted) {
        setRecipes(r);
        setError(false);
        setLoading(false);
    } }).catch(() => { if (!c.signal.aborted) {
        setError(true);
        setLoading(false);
    } }); return () => c.abort(); }, [auth.user, attempt]);
    const tr = (key: string) => t(`myLab.${key}` as 'myLab.title');
    async function run(action: () => Promise<unknown>) { if (busy)
        return; setBusy(true); setError(false); try {
        await action();
        setRecipes(await api.listRecipes());
    }
    catch {
        setError(true);
    }
    finally {
        setBusy(false);
    } }
    const visual = useMemo(() => recipes.map(r => { const analysis = analyzeMixture({ entries: r.entries }); return { ...r, appearance: analysis.color, ai: r.origin === 'ai-generated', tested: r.testingStatus === 'lab-tested', flavors: ['sweetness', 'sourness', 'saltiness', 'creaminess', 'heat', 'smokiness'].map(k => ({ key: k, value: analysis.sensory[k as keyof typeof analysis.sensory].score })) }; }), [recipes]);
    const chosen = recipes.find(r => r.id === selected), pair = compare.map(id => recipes.find(r => r.id === id)).filter((r): r is SavedRecipe => Boolean(r));
    const compared = pair.length === 2 ? evaluateCandidate(pair[0]!.entries, pair[1]!.entries, [], context.ingredients.flatMap(i => i.product ? [i.product] : [])) : null;
    let scaled: ReturnType<typeof scaleRecipe> | null = null;
    try {
        if (chosen)
            scaled = scaleRecipe(chosen.entries, Number(kg) * 1000);
    }
    catch { /* Invalid quantities keep export unavailable. */ }
    function openBatch(n: number | null) { setSelected(recipes[0]?.id ?? ''); setKg(String(n ?? 1)); setBatch(n); }
    async function exportBatch() { if (!chosen || !scaled || auth.user?.accountType !== 'restaurant')
        return; setBusy(true); setError(false); try {
        const result = await api.getBatch(chosen.id, Number(kg) * 1000);
        const lines = [tr('batchProduction'), result.recipe.name, new Date().toISOString(), tr('targetKg') + ': ' + kg, tr(result.recipe.testingStatus === 'lab-tested' ? 'tested' : 'untested'), tr('missingCosts'), tr('estimates'), tr('allergenNote'), ...result.entries.map(e => { const i = context.ingredients.find(i => i.key === ingredientKey(e)); return (i ? name(i) : e.ingredientId) + '\t' + e.grams + ' g'; }), ...result.recipe.preparation];
        const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'saucelab-batch.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    catch {
        setError(true);
    }
    finally {
        setBusy(false);
    } }
    if (auth.status === 'loading')
        return <PageLoader />;
    if (auth.status === 'error')
        return <section className="ml-page mlv2 mlv2-guest"><p role="alert">{tr('error')}</p><button onClick={auth.retry}>{tr('retry')}</button></section>;
    if (!auth.user)
        return <section className="ml-page mlv2 mlv2-guest"><h1>{tr('title')}</h1><p>{tr('signInNote')}</p><Link to="/login?returnTo=/my-lab">{t('auth.signIn')}</Link></section>;
    return <><MyLabVisual locale={i18n.resolvedLanguage ?? 'en'} title={<Trans i18nKey="myLab.styledTitle" components={{em:<em/>}}/>} name={auth.user.restaurant?.businessName ?? auth.user.name} restaurant={auth.user.accountType === 'restaurant'} {...(auth.user.restaurant?.city ? { location: auth.user.restaurant.city } : {})} recipes={visual} experiments={null} savings={null} activities={recipes.slice(0, 5).map(r => ({ id: r.id, title: r.name, detail: tr(r.version > 1 ? 'updated' : 'saved'), time: new Date(r.updatedAt).toLocaleDateString(i18n.resolvedLanguage) }))} t={tr} busy={busy} onOpen={id => void navigate('/lab?recipe=' + id)} onFavorite={id => void run(async () => { const r = recipes.find(r => r.id === id)!; await api.updateRecipe(id, { favorite: !r.favorite }); })} onDuplicate={id => void run(() => api.duplicateRecipe(id))} onEdit={id => setEdit(recipes.find(r => r.id === id)!)} onDelete={id => setRemove(recipes.find(r => r.id === id)!)} onCompare={id => setCompare(old => old.includes(id) ? old : old.length < 2 ? [...old, id] : [id])} onManage={() => { openBatch(1); }} onScale={openBatch} onBatch={() => openBatch(1)} onActivity={() => setActivity(true)}/>
 {(loading || error) && <aside className="ml-notice" role={error ? 'alert' : 'status'}>{tr(error ? 'error' : 'loading')}{error && <button onClick={() => setAttempt(n => n + 1)}>{tr('retry')}</button>}</aside>}
 {edit && <RecipeDialog title={tr('edit')} onClose={() => { if (!busy)
        setEdit(null); }}>{error && <p role="alert">{tr('error')}</p>}<RecipeForm initial={edit} restaurant={auth.user.accountType === 'restaurant'} busy={busy} onSubmit={v => void run(async () => { await api.updateRecipe(edit.id, v); setEdit(null); })}/></RecipeDialog>}
 {remove && <RecipeDialog title={tr('delete')} onClose={() => { if (!busy)
        setRemove(null); }}>{error && <p role="alert">{tr('error')}</p>}<p>{tr('deleteNote')} {remove.name}</p><button disabled={busy} onClick={() => void run(async () => { await api.deleteRecipe(remove.id); setRemove(null); })}>{tr('delete')}</button></RecipeDialog>}
 {pair.length > 0 && <RecipeDialog title={tr('compare')} onClose={() => setCompare([])}>{pair.length === 1 ? <><p>{tr('chooseSecond')}</p><select aria-label={tr('compare')} defaultValue="" onChange={e => setCompare([pair[0]!.id, e.target.value])}><option value="" disabled>{tr('chooseRecipe')}</option>{recipes.filter(r => r.id !== pair[0]!.id).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></> : <><h3>{pair.map(r => r.name).join(' / ')}</h3><p>{tr('estimates')}</p><table><thead><tr><th>{tr('flavor')}</th>{pair.map(r => <th key={r.id}>{r.name}</th>)}</tr></thead><tbody>{compared?.dimensions.map(d => <tr key={d.dimension}><th>{tr(d.dimension)}</th><td>{formatFlavorScore(d.before, i18n.resolvedLanguage)}</td><td>{formatFlavorScore(d.after, i18n.resolvedLanguage)}</td></tr>)}</tbody></table><table><tbody>{[...new Set(pair.flatMap(r => r.entries.map(ingredientKey)))].map(key => { const ingredient = context.ingredients.find(i => i.key === key); return <tr key={key}><th>{ingredient ? name(ingredient) : key}</th>{pair.map(r => <td key={r.id}>{r.entries.find(e => ingredientKey(e) === key)?.grams ?? 0} g</td>)}</tr>; })}</tbody></table><p>{tr('missingCosts')}</p><p>{tr('allergenNote')}</p></>}</RecipeDialog>}
 {batch !== undefined && <RecipeDialog title={tr('restaurantLab')} onClose={() => { if (!busy) setBatch(undefined); }}>{error && <p role="alert">{tr('error')}</p>}<label>{tr('chooseRecipe')}<select value={selected} onChange={e => setSelected(e.target.value)}>{!recipes.length && <option value="">{tr('empty')}</option>}{recipes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label>{tr('targetKg')}<input type="number" min="0.00001" max="1000000" step="0.00001" value={kg} onChange={e => setKg(e.target.value)}/></label><p>{tr('missingCosts')}</p>{scaled && <table><tbody>{scaled.map(e => { const i = context.ingredients.find(i => i.key === ingredientKey(e)); return <tr key={ingredientKey(e)}><th>{i ? name(i) : e.ingredientId}</th><td>{e.grams} g</td></tr>; })}</tbody></table>}<button disabled={!scaled || busy} onClick={() => void exportBatch()}>{tr('createBatch')}</button><p>{tr('noPour')}</p>{chosen && <div><button disabled={busy} onClick={() => {setBatch(undefined);setEdit(chosen);}}>{tr('edit')}</button><button disabled={busy} onClick={() => void run(() => api.duplicateRecipe(chosen.id))}>{tr('duplicate')}</button><button disabled={busy} onClick={() => {setBatch(undefined);setRemove(chosen);}}>{tr('delete')}</button></div>}</RecipeDialog>}
 {activity && <RecipeDialog title={tr('recentActivity')} onClose={() => setActivity(false)}><p>{tr('derivedHistory')}</p>{recipes.map(r => <p key={r.id}>{r.name} {'\u2014'} {new Date(r.updatedAt).toLocaleString(i18n.resolvedLanguage)}</p>)}</RecipeDialog>}
 </>;
}
