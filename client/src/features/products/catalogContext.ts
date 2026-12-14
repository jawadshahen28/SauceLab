import { createContext, useContext } from 'react';
import type { Product } from '@saucelab/shared';

export const CatalogContext = createContext<{ products: readonly Product[]; status: 'loading' | 'database' | 'fallback'; retry: () => void } | null>(null);
export function useCatalog() {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error('CatalogProvider is required');
  return catalog;
}
