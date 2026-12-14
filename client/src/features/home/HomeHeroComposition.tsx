import { useTranslation } from 'react-i18next';

// Supplied promotional artwork is intentionally confined to Home. Catalog and
// Lab imagery continue to resolve from the authentic product photography.
export function HomeHeroComposition() {
  const { t } = useTranslation();
  return (
    <div className="home-hero-composition" role="group" aria-label={t('landing.hero.composition')}>
      <img className="home-hero-bottles" src="/assets/home/home-hero-bottles.webp" width="1457" height="1080" alt="" aria-hidden="true" fetchPriority="high" decoding="async" />
    </div>
  );
}
