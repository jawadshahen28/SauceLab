import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';

export function Brand() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="brand-lockup" aria-label={t('brandHome')}>
      <img className="progress-logo" src="/assets/logos/progress-logo.png" width="1000" height="515" alt={t('progressLogo')} />
      <span className="brand-divider" aria-hidden="true" />
      <span className="brand-wordmark">
        <span className="brand-name" dir="ltr">{t('wordmark.sauce')}<span>{t('wordmark.lab')}</span></span>
        <span className="brand-tagline">{t('tagline')}</span>
      </span>
    </Link>
  );
}
