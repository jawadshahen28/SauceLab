import { ArrowLeft, FlaskConical } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { PageKey } from '../lib/navigation';

export function ComingSoonPage({ page }: { page: PageKey }) {
  const { t } = useTranslation();
  return (
    <section className="site-container coming-soon">
      <FlaskConical size={40} className="text-gold" aria-hidden="true" />
      <p className="eyebrow">{t('comingSoon.label')}</p>
      <h1>{t(`nav.${page}`)}</h1>
      <p>{t('comingSoon.description')}</p>
      <Link to="/" className="button button-primary"><ArrowLeft className="directional-icon" size={18} aria-hidden="true" />{t('home')}</Link>
    </section>
  );
}
