import { Outlet } from 'react-router';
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
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">{t('skipToContent')}</a>
      <SiteHeader />
      <RouteEffects />
      <main id="main-content" tabIndex={-1}><CatalogSourceNotice /><Suspense fallback={<PageLoader />}><Outlet /></Suspense></main>
      <SiteFooter />
    </div>
  );
}
import { Suspense } from 'react';
