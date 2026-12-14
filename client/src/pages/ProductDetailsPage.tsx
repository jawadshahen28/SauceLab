import { ArrowRight, BadgeInfo } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { findProductBySlug } from '../features/products/catalog';
import { useCatalog } from '../features/products/catalogContext';
import { PageLoader } from '../components/PageLoader';

import { ProductDetailAdapter } from '../features/products/details/ProductDetailAdapter';

export function ProductDetailsPage() {
  const { t } = useTranslation();
  const { productId } = useParams();
  const { products, status } = useCatalog();
  const product = findProductBySlug(productId ?? '', products);
  if (!product && status === 'loading') return <PageLoader />;
  if (!product) return <section className="site-container coming-soon"><BadgeInfo size={38} className="text-gold" aria-hidden="true" /><h1>{t('catalog.notFoundTitle')}</h1><p>{t('catalog.notFoundDescription')}</p><Link className="button button-primary" to="/products">{t('products.exploreAll')}<ArrowRight size={18} className="directional-icon" aria-hidden="true" /></Link></section>;

  return <ProductDetailAdapter product={product} />;
}
