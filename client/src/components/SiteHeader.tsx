import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { ArrowUpRight, LogIn, Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Brand } from './Brand';
import { LanguageSwitcher } from './LanguageSwitcher';
import { mainNavigation } from '../lib/navigation';
import { useAuth } from '../features/auth/authContext';
import { AccountMenu } from '../features/auth/AccountMenu';

export function SiteHeader() {
  const { t } = useTranslation();
  const { user, status } = useAuth();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const location = useLocation();
  // A location key also closes the menu when navigating to the current route.
  const [menuLocation, setMenuLocation] = useState(location.key);
  const expanded = open && menuLocation === location.key;

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1121px)');
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  function closeMenu() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector<HTMLElement>('a')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
      if (event.key === 'Tab') {
        const elements = [toggleRef.current, ...Array.from(panelRef.current?.querySelectorAll<HTMLElement>('a, button') ?? [])].filter((element): element is HTMLElement => element !== null);
        const first = elements[0];
        const last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKeyDown); };
  }, [expanded]);

  return (
    <header className={`site-header${location.pathname === '/' ? ' site-header-home' : ''}`}>
      <div className="site-container header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label={t('nav.main')}>
          {mainNavigation.map(({ to, key, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}>
              <Icon size={16} aria-hidden="true" />{t(`nav.${key}`)}
            </NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <div className="header-language"><LanguageSwitcher /></div>
          {status === 'loading' ? <span className="account-loading" role="status">{t('auth.loading')}</span> : user ? <AccountMenu /> : <Link to="/login" className="sign-in" aria-label={t('nav.login')}><LogIn size={16} aria-hidden="true" /><span>{t('nav.login')}</span></Link>}
          <button ref={toggleRef} className="menu-toggle" aria-label={t(expanded ? 'nav.closeMenu' : 'nav.openMenu')} aria-expanded={expanded} aria-controls="mobile-navigation" onClick={() => { setMenuLocation(location.key); setOpen(!expanded); }}>
            {expanded ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mobile-menu-layer">
          <button className="menu-scrim" aria-label={t('nav.closeMenu')} tabIndex={-1} onClick={() => { setOpen(false); toggleRef.current?.focus(); }} />
          <nav ref={panelRef} id="mobile-navigation" className="mobile-navigation" aria-label={t('nav.mobile')}>
            {mainNavigation.map(({ to, key, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} onClick={closeMenu}><Icon size={21} aria-hidden="true" />{t(`nav.${key}`)}<ArrowUpRight className="directional-icon" size={18} aria-hidden="true" /></NavLink>)}
            <Link to="/about-progress" onClick={closeMenu}>{t('nav.about')}</Link>
            <Link to={user ? '/profile' : '/login'} onClick={closeMenu}>{t(user ? 'nav.profile' : 'nav.login')}</Link>
            <div className="mobile-language"><LanguageSwitcher /></div>
          </nav>
        </div>
      )}
    </header>
  );
}
