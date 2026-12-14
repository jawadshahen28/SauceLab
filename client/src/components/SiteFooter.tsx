import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Brand } from './Brand';
import { LanguageSwitcher } from './LanguageSwitcher';
import { mainNavigation } from '../lib/navigation';

export function SiteFooter() {
  const { t } = useTranslation();
  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-main">
          <div className="footer-intro"><Brand /><p>{t('footer.description')}</p></div>
          <nav className="footer-navigation" aria-label={t('nav.footer')}>
            {mainNavigation.map(({ to, key }) => <Link key={to} to={to}>{t(`nav.${key}`)}</Link>)}
            <Link to="/about-progress">{t('nav.about')}</Link>
          </nav>
          <div className="footer-languages"><p className="eyebrow">{t('language')}</p><LanguageSwitcher /><p className="preview-note">{t('footer.preview')}</p></div>
        </div>
        <div className="footer-bottom"><p>{t('footer.copyright', { year: new Date().getFullYear() })}</p><p>{t('footer.branding')}</p></div>
      </div>
    </footer>
  );
}
