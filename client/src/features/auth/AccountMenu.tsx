import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { UserRound, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from './authContext';
import { authErrorKey } from './formHelpers';

export function AccountMenu() {
  const { user, logout } = useAuth(); const { t } = useTranslation(); const location = useLocation();
  const [open, setOpen] = useState(false); const [error, setError] = useState<unknown>(null); const [busy, setBusy] = useState(false); const root = useRef<HTMLDivElement>(null); const button = useRef<HTMLButtonElement>(null);
  const [menuLocation, setMenuLocation] = useState(location.key); const expanded = open && menuLocation === location.key;
  useEffect(() => {
    if (!expanded) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [expanded]);
  if (!user) return null;
  async function signOut() { setBusy(true); setError(null); try { await logout(); setOpen(false); } catch (failure) { setError(failure); } finally { setBusy(false); } }
  return <div className="account-menu" ref={root} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}><button ref={button} type="button" className="account-toggle" aria-label={t('auth.accountMenu', { name: user.restaurant?.businessName ?? user.name })} aria-expanded={expanded} aria-controls="account-dropdown" onClick={() => { setMenuLocation(location.key); setOpen(!expanded); }}><UserRound size={18} /><span>{user.restaurant?.businessName ?? user.name}</span><ChevronDown size={13} /></button>{expanded && <div id="account-dropdown" className="account-dropdown"><Link to="/profile">{t('nav.profile')}</Link><Link to="/my-lab">{t('nav.myLab')}</Link><button disabled={busy} onClick={() => void signOut()}>{t('auth.signOut')}</button>{error != null && <p role="alert" className="form-error">{t(authErrorKey(error))}</p>}</div>}</div>;
}
