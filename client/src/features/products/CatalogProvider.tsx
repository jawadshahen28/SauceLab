import { useEffect, useState, type ReactNode } from 'react';
import { seedProducts } from '@saucelab/shared';
import { CatalogContext } from './catalogContext';
import { fetchProducts } from '../../services/products';

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState(seedProducts);
  const [status, setStatus] = useState<'loading' | 'database' | 'fallback'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await fetchProducts(controller.signal);
        if (!controller.signal.aborted) { setProducts(result.data); setStatus('database'); }
      } catch {
        if (!controller.signal.aborted) { setProducts(seedProducts); setStatus('fallback'); }
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);
  function retry() { setStatus('loading'); setAttempt((previous) => previous + 1); }
  return <CatalogContext.Provider value={{ products, status, retry }}>{children}</CatalogContext.Provider>;
}
