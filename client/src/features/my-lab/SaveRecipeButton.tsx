import { useState } from 'react';
import { Link } from 'react-router';
import { Bookmark, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/authContext';
import { useMixture } from '../lab/mixtureContext';
import { RecipeDialog } from './RecipeDialog';
import { RecipeForm } from './RecipeForm';
import { saveRecipe } from '../../services/recipes';
export function SaveRecipeButton({ locked }: {
    locked: boolean;
}) { const { t } = useTranslation(), auth = useAuth(), context = useMixture(); const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(false), [saved, setSaved] = useState(false); return <><button className="lab-toolbar-save" type="button" disabled={locked || !context.ready || !context.history.present.entries.length} onClick={() => { setOpen(true); setSaved(false); setError(false); }}><Sparkles size={24}/><span>{t('lab.actions.save')}</span><Bookmark size={19}/></button>{open && <RecipeDialog title={t('lab.actions.save')} onClose={() => { if (!busy)
    setOpen(false); }}>{!auth.user ? <><p>{t('myLab.signInNote')}</p><Link to="/login?returnTo=/my-lab">{t('auth.signIn')}</Link></> : saved ? <><p role="status">{t('myLab.saved')}</p><Link to="/my-lab">{t('nav.myLab')}</Link></> : <RecipeForm restaurant={auth.user.accountType === 'restaurant'} busy={busy} onSubmit={v => { setBusy(true); setError(false); void saveRecipe({ ...v, entries: context.history.present.entries }).then(() => setSaved(true)).catch(() => setError(true)).finally(() => setBusy(false)); }}/>}{error && <p role="alert">{t('myLab.error')}</p>}</RecipeDialog>}</>; }
