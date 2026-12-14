import { Navigate, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from './authContext';
import { PageLoader } from '../../components/PageLoader';
import { safeReturnDestination } from './formHelpers';

export function ProtectedRoute() {
  const { user, pending, status, retry } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  if (status === 'loading') return <PageLoader />;
  if (status === 'error') return <section className="auth-section"><div className="auth-card"><p role="alert">{t('auth.errors.UNAVAILABLE')}</p><button className="button button-primary" onClick={retry}>{t('auth.retry')}</button></div></section>;
  return user ? <Outlet /> : <Navigate to={`${pending ? '/verify-email' : '/login'}?returnTo=${encodeURIComponent(safeReturnDestination(location.pathname))}`} replace />;
}
