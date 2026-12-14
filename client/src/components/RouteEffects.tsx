import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { mainNavigation, type PageKey } from '../lib/navigation';
import { findProductBySlug, localized } from '../features/products/catalog';
import { useCatalog } from '../features/products/catalogContext';

const secondaryTitles: Record<string, PageKey> = {
  '/about-progress': 'about', '/login': 'login', '/register': 'register', '/profile': 'profile', '/settings': 'profile', '/verify-email': 'verifyEmail'
};

export function RouteEffects() {
  const location = useLocation();
  const { products } = useCatalog();
  const { t, i18n } = useTranslation();
  useEffect(() => {
    const key = mainNavigation.find(({ to }) => to !== '/' && (location.pathname === to || location.pathname.startsWith(`${to}/`)))?.key ?? secondaryTitles[location.pathname];
    const product = location.pathname.startsWith('/products/') ? findProductBySlug(location.pathname.slice('/products/'.length), products) : undefined;
    document.title = product ? `${localized(product.names, i18n.resolvedLanguage)} · ${t('brand')}` : key ? `${t(`nav.${key}`)} · ${t('brand')}` : t('pageTitle');
  }, [location.pathname, i18n.resolvedLanguage, t, products]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }, [location.pathname]);
  return null;
}
