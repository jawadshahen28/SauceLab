import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function PageLoader() {
  const { t } = useTranslation();
  return <div role="status" className="page-loader"><LoaderCircle size={23} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />{t('loadingPage')}</div>;
}
