import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../locales/en/translation.json';
import ar from '../locales/ar/translation.json';
import tr from '../locales/tr/translation.json';

export const languages = ['en', 'ar', 'tr'] as const;
export type Language = (typeof languages)[number];
const storageKey = 'saucelab.language';

function isLanguage(value: unknown): value is Language {
  return languages.some((language) => language === value);
}

function savedLanguage(): Language {
  try {
    const stored = localStorage.getItem(storageKey);
    return isLanguage(stored) ? stored : 'en';
  } catch {
    return 'en';
  }
}

function synchronizeDocument(language: string) {
  const supported = isLanguage(language) ? language : 'en';
  document.documentElement.lang = supported;
  document.documentElement.dir = supported === 'ar' ? 'rtl' : 'ltr';
  document.title = i18n.t('pageTitle');
  try {
    localStorage.setItem(storageKey, supported);
  } catch {
    // Language switching still works when browser storage is disabled.
  }
}

i18n.on('languageChanged', synchronizeDocument);
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar }, tr: { translation: tr } },
  lng: savedLanguage(),
  fallbackLng: 'en',
  supportedLngs: [...languages],
  interpolation: { escapeValue: false }
});
synchronizeDocument(i18n.language);

export default i18n;
