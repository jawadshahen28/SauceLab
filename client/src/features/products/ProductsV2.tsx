import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Product } from './catalog';
import { CanonicalProductImage } from './CanonicalProductImage';
import './products-v2.css';

type Props = {
  heroProducts: readonly Product[];
  title: ReactNode;
  intro: string;
  children: ReactNode;
};

// Adapted from the supplied ProductsV2 controlled presentation. Existing route
// state, catalog validation, cards and actions are supplied by ProductsPage.
export function ProductsV2({ heroProducts, title, intro, children }: Props) {
  const { t, i18n } = useTranslation();
  return <div className="products-page sl-pv2" dir={i18n.dir()}>
    <section className="sl-pv2-hero" aria-labelledby="catalog-title">
      <div className="sl-pv2-ribbon" aria-hidden="true" />
      <div className="sl-pv2-copy"><h1 id="catalog-title">{title}</h1><p>{intro}</p><span aria-hidden="true" className="sl-pv2-gold-stroke" /></div>
      <div className="sl-pv2-scene" role="group" aria-label={t('landing.hero.composition')}>
        <img className="sl-pv2-chilies" src="/assets/products-v2/decor/red-chilies.webp" alt="" />
        {heroProducts.map((product, index) => <CanonicalProductImage key={product.id} product={product} decorative loading="eager" fetchPriority="high" className={`sl-pv2-hero-bottle sl-pv2-hero-bottle-${index}`} />)}
        <img className="sl-pv2-garnish" src="/assets/products-v2/decor/hero-garnish.webp" alt="" />
      </div>
    </section>
    <div className="sl-pv2-content catalog-content site-container">{children}</div>
  </div>;
}
