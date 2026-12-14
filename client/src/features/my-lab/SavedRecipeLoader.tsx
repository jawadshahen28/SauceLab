import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { totalWeight, type SavedRecipe, type RecipeProposal, type MixtureDraft } from '@saucelab/shared';
import { useMixture } from '../lab/mixtureContext';
import { getRecipe } from '../../services/recipes';
import { RecipeDialog } from './RecipeDialog';
export function SavedRecipeLoader({ locked, onApply }: {
    locked: boolean;
    onApply: (p: RecipeProposal, expected: MixtureDraft) => boolean;
}) { const [params, setParams] = useSearchParams(), id = params.get('recipe'); const [recipe, setRecipe] = useState<SavedRecipe | null>(null), [error, setError] = useState(false); const context = useMixture(), { t } = useTranslation(); useEffect(() => { if (!id)
    return; const c = new AbortController(); void getRecipe(id, c.signal).then(r => { if (!c.signal.aborted)
    setRecipe(r); }).catch(() => { if (!c.signal.aborted)
    setError(true); }); return () => c.abort(); }, [id]); function close() { setRecipe(null); setError(false); setParams(p => { const n = new URLSearchParams(p); n.delete('recipe'); return n; }, { replace: true }); } if (!id)
    return null; return <RecipeDialog title={t('myLab.open')} onClose={close}>{error ? <p role="alert">{t('myLab.error')}</p> : recipe ? <><h3>{recipe.name}</h3><p>{t('myLab.replaceNote')}</p><p>{totalWeight(recipe.entries)} g</p><button disabled={locked || !context.ready} onClick={() => { const ok = onApply({ id: recipe.id, name: recipe.name, description: recipe.description, entries: recipe.entries, totalGrams: totalWeight(recipe.entries), steps: recipe.preparation.length ? recipe.preparation : [t('myLab.untested')], operation: 'new-batch' }, context.history.present); if (ok)
    close();
else
    setError(true); }}>{t('myLab.confirmOpen')}</button></> : <p role="status">{t('myLab.loading')}</p>}</RecipeDialog>; }
