import { useTranslation } from 'react-i18next';
import { languages } from '../lib/i18n';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <div role="group" aria-label={t('language')} className="language-switcher">
      {languages.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-label={t(`languages.${language}`)}
          aria-pressed={i18n.resolvedLanguage === language}
          onClick={() => void i18n.changeLanguage(language)}
          className="language-button"
        >
          {language.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
