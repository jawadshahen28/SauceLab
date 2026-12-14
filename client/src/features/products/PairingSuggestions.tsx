import { UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Product } from './catalog';

export function PairingSuggestions({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const names = product.pairings.map((pairing) => t(`catalog.pairings.${pairing}`));
  return <div className="pairing-suggestions"><p><UtensilsCrossed size={15} aria-hidden="true" />{t('catalog.suggestedPairings')}</p><span>{new Intl.ListFormat(i18n.resolvedLanguage, { style: 'short', type: 'conjunction' }).format(names)}</span></div>;
}
