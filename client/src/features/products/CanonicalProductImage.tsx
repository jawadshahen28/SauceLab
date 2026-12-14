import type { ImgHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { localized, type Product } from './catalog';

// Products listing artwork is authoritative for the listing/detail experience.
const bottleFiles: Readonly<Record<string, string>> = {
  mexicano: 'mexicano',
  barbecue: 'barbecue',
  'hot-chili': 'hot-chili',
  'hot-ketchup': 'hot-ketchup',
  ketchup: 'regular-ketchup',
  amba: 'amba',
  mustard: 'yellow-mustard',
  'thousand-island': 'thousand-island',
  'sweet-chili': 'sweet-chili',
  mayonnaise: 'real-mayonnaise',
};

type Props = { product: Product; decorative?: boolean } & Pick<ImgHTMLAttributes<HTMLImageElement>, 'className' | 'loading' | 'fetchPriority'>;

export function CanonicalProductImage({ product, decorative = false, loading = 'lazy', ...props }: Props) {
  const { i18n } = useTranslation();
  const file = bottleFiles[product.id];
  return <img {...props} src={file ? `/assets/products-redesign/bottles/${file}.webp` : product.images.main} width={file ? 320 : product.images.width} height={file ? 520 : product.images.height} alt={decorative ? '' : localized(product.names, i18n.resolvedLanguage)} loading={loading} decoding="async" />;
}
