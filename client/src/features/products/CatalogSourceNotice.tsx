import { Database, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCatalog } from './catalogContext';

export function CatalogSourceNotice() {
  const { t } = useTranslation();
  const { status, products, retry } = useCatalog();
  if (status === 'database' && products.length > 0) return null;
  return <div className={`catalog-source-notice source-${status}`}><div className="site-container"><p role="note" aria-live="polite"><Database size={15} aria-hidden="true" />{t(status === 'database' && products.length === 0 ? 'catalogSource.empty' : `catalogSource.${status}`)}</p><button type="button" onClick={retry} disabled={status === 'loading'}><RefreshCw size={14} aria-hidden="true" />{t('catalogSource.retry')}</button></div></div>;
}
