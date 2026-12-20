import { useTranslation } from 'react-i18next';

// Use the exact original bottle URLs used by the Products cards.
export function HomeHeroComposition() {
  const { t } = useTranslation();
  return (
    <div className="home-hero-composition" role="group" aria-label={t('landing.hero.composition')}>
      <div className="home-v2-bottles" aria-hidden="true">
        <img className="v2-bottle hero-product-hot" src="/assets/products-redesign/bottles/hot-chili.webp" width="450" height="575" alt="" fetchPriority="high" />
        <img className="v2-bottle hero-product-island" src="/assets/products-redesign/bottles/thousand-island.webp" width="450" height="610" alt="" fetchPriority="high" />
        <img className="v2-bottle hero-product-sweet" src="/assets/products-redesign/bottles/sweet-chili.webp" width="450" height="599" alt="" fetchPriority="high" />
      </div>
    </div>
  );
}
