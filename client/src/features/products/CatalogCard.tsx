import { ArrowUpRight, FlaskConical } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { productDetailsPath, localized, type Product } from './catalog';
import { productLabPath } from './labSelection';
import { CanonicalProductImage } from './CanonicalProductImage';
import { PairingSuggestions } from './PairingSuggestions';

export function CatalogCard({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const name = localized(product.names, i18n.resolvedLanguage);
  return (
    <article className="catalog-card" aria-labelledby={`product-${product.id}`}>
      <Link to={productDetailsPath(product)} className="catalog-card-image" aria-label={t('products.exploreNamed', { name })} tabIndex={-1}>
        <CanonicalProductImage product={product} decorative />
      </Link>
      <div className="catalog-card-copy"><h2 id={`product-${product.id}`}><Link to={productDetailsPath(product)}>{name}</Link></h2>
        <p className="catalog-description">{localized(product.descriptions, i18n.resolvedLanguage)}</p>
        <PairingSuggestions product={product} />
      </div>
      <div className="catalog-card-actions"><Link className="catalog-details-link" to={productDetailsPath(product)}>{t('catalog.viewDetails')}<ArrowUpRight size={15} className="directional-icon" aria-hidden="true" /></Link><Link className="button button-primary" to={productLabPath(product)} aria-label={t('catalog.useNamedInLab', { name })}><FlaskConical size={15} aria-hidden="true" />{t('catalog.useInLab')}</Link></div>
    </article>
  );
}
