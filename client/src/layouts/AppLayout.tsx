import { Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SiteHeader } from '../components/SiteHeader';
import { SiteFooter } from '../components/SiteFooter';
import { RouteEffects } from '../components/RouteEffects';
import { PageLoader } from '../components/PageLoader';
import { CatalogProvider } from '../features/products/CatalogProvider';
import { CatalogSourceNotice } from '../features/products/CatalogSourceNotice';
import { MixtureProvider } from '../features/lab/MixtureProvider';

export function AppLayout() {
  return <CatalogProvider><MixtureProvider><LayoutContent /></MixtureProvider></CatalogProvider>;
}

function LayoutContent() {
  const { t } = useTranslation();
  const pathname = useLocation().pathname;
  const isHome = pathname === '/';
  return (
    <div className={`app-shell${isHome ? ' home-v2-shell' : pathname === '/where-to-buy' ? ' locator-v2-shell' : pathname === '/products' ? ' products-v2-shell' : pathname === '/experiments' ? ' experiments-v2-shell' : pathname === '/my-lab' ? ' my-lab-v2-shell' : pathname === '/about-progress' ? ' about-v2-shell' : pathname === '/login' || pathname === '/register' ? ' login-v2-shell' : ''}`}>
      <a className="skip-link" href="#main-content">{t('skipToContent')}</a>
      <SiteHeader />
      <RouteEffects />
      <main id="main-content" tabIndex={-1}><CatalogSourceNotice /><Suspense fallback={<PageLoader />}><Outlet /></Suspense></main>
      <SiteFooter />
    </div>
  );
}
import { Suspense } from 'react';
