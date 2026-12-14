import type { ImgHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { localized, type Product } from './catalog';

type Props = { product: Product } & Pick<ImgHTMLAttributes<HTMLImageElement>, 'className' | 'sizes' | 'loading' | 'fetchPriority'>;

export function ProductImage({ product, loading = 'lazy', sizes = '(max-width: 600px) 180px, 260px', ...props }: Props) {
  const { i18n } = useTranslation();
  return <img {...props} src={product.images.main} srcSet={`${product.images.card} 320w, ${product.images.main} 800w`} sizes={sizes} width={product.images.width} height={product.images.height} alt={localized(product.names, i18n.resolvedLanguage)} loading={loading} decoding="async" />;
}
