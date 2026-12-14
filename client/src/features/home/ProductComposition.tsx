import { useTranslation } from 'react-i18next';
import { findProductById } from '../products/catalog';
import { ProductImage } from '../products/ProductImage';
import { useCatalog } from '../products/catalogContext';

const composition = [
  { id: 'hot-chili', className: 'bottle-left', priority: 'high' },
  { id: 'sweet-chili', className: 'bottle-right', priority: 'auto' },
  { id: 'thousand-island', className: 'bottle-center', priority: 'high' }
] as const;

export function ProductComposition() {
  const { t } = useTranslation();
  const { products } = useCatalog();
  return (
    <div className="product-composition" role="group" aria-label={t('landing.hero.composition')}>
      <img className="hero-bowl-photo" src="/assets/home/hero-sauce-bowl-marble.webp" width="1536" height="768" alt="" aria-hidden="true" fetchPriority="high" decoding="async" />
      <img className="hero-tomatoes" src="/assets/home/hero-tomatoes.webp" width="242" height="280" alt="" aria-hidden="true" decoding="async" />
      {composition.map(({ id, className, priority }) => {
        const product = findProductById(id, products);
        return product ? <ProductImage key={id} product={product} className={`hero-bottle ${className}`} loading="eager" fetchPriority={priority} sizes="(max-width: 600px) 170px, 440px" /> : null;
      })}
      <img className="hero-red-chilies" src="/assets/home/hero-red-chilies.webp" width="91" height="43" alt="" aria-hidden="true" decoding="async" />
      <img className="hero-peppercorns" src="/assets/home/hero-peppercorns.webp" width="120" height="45" alt="" aria-hidden="true" decoding="async" />
    </div>
  );
}
