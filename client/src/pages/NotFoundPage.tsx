import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="site-container coming-soon">
      <h1 className="mb-6 text-2xl font-semibold">{t('notFound')}</h1>
      <Link className="button button-primary" to="/">{t('home')}</Link>
    </div>
  );
}
