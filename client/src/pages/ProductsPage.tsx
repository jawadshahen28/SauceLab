import { BadgeCheck, ChefHat, ChevronDown, Filter, FlaskConical, Info, Search, SearchX, UtensilsCrossed, X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { CatalogCard } from '../features/products/CatalogCard';
import { productCategories, isProductCategory } from '../features/products/catalog';
import { discoverProducts } from '../features/products/discovery';
import { SupportingIngredients } from '../features/products/SupportingIngredients';
import { Reveal } from '../components/Reveal';
import { useCatalog } from '../features/products/catalogContext';
import '../features/products/products-feature-strip.css';

export function ProductsPage() {
  const { t, i18n } = useTranslation();
  const { products } = useCatalog();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const categoryParam = params.get('category');
  const category = isProductCategory(categoryParam) ? categoryParam : 'all';
  const filtered = discoverProducts(products, query, category);
  const active = query !== '' || category !== 'all';
  const categoryButtons = (className: string) => <div className={`category-filters ${className}`} role="group" aria-label={t('catalog.filterLabel')}>{(['all', ...productCategories] as const).map((item) => <button type="button" key={item} aria-pressed={category === item} onClick={() => update('category', item)}>{t(`catalog.categories.${item}`)}</button>)}</div>;

  function update(name: 'q' | 'category', value: string) {
    // Read the latest URL: a previous navigation may still await its React render.
    const next = new URLSearchParams(window.location.search);
    if (!value || (name === 'category' && value === 'all')) next.delete(name);
    else next.set(name, value);
    setParams(next, { replace: true });
  }

  function clear() {
    const next = new URLSearchParams(window.location.search);
    next.delete('q'); next.delete('category');
    setParams(next, { replace: true });
  }

  return <div className="products-page">
    <section className="collection-hero products-redesign-hero" aria-labelledby="catalog-title"><div className="site-container collection-hero-grid"><Reveal className="collection-hero-copy"><h1 id="catalog-title"><Trans i18nKey="catalog.headline" values={{ brand: t('progress') }} components={{ brand: <em /> }} /></h1><p>{t('catalog.intro')}</p></Reveal><div className="collection-hero-art"><img className="products-hero-scene" src="/assets/products-redesign/products-hero-bowl.webp" alt="" width="1365" height="768" loading="eager" fetchPriority="high" /></div></div></section>
    <div className="site-container catalog-content">
      <section className="discovery-controls" aria-label={t('catalog.discovery')}>
        <div className="products-toolbar-row">
          <div className="search-row"><div className="catalog-search"><Search size={17} aria-hidden="true" /><label className="sr-only" htmlFor="product-search">{t('catalog.searchLabel')}</label><input id="product-search" type="search" value={query} onChange={(event) => update('q', event.target.value)} placeholder={t('catalog.searchPlaceholder')} autoComplete="off" aria-controls="catalog-results" /></div><button type="button" className="clear-filters" onClick={clear} disabled={!active}><X size={14} aria-hidden="true" />{t('catalog.clearFilters')}</button></div>
          {categoryButtons('desktop-category-filters')}
          <details className="products-mobile-filters"><summary><Filter size={15} aria-hidden="true" />{t('catalog.filterLabel')}<ChevronDown size={15} aria-hidden="true" /></summary>{categoryButtons('mobile-category-filters')}</details>
          <div className="catalog-results-meta"><p role="status" className="catalog-result-count">{t('catalog.results', { amount: new Intl.NumberFormat(i18n.resolvedLanguage).format(filtered.length) })}</p><p className="catalog-editorial-note"><Info size={13} aria-hidden="true" />{t('catalog.editorialNote')}</p></div>
        </div>
      </section>
      <section id="catalog-results" className="catalog-results" aria-label={t('catalog.resultsLabel')}>
        {filtered.length ? <div className="catalog-grid">{filtered.map((product) => <CatalogCard key={product.id} product={product} />)}</div> : <div className="catalog-empty"><SearchX size={35} strokeWidth={1.3} aria-hidden="true" /><h2>{t('catalog.emptyTitle')}</h2><p>{t('catalog.emptyDescription')}</p><button className="button button-secondary" type="button" onClick={clear}>{t('catalog.reset')}</button></div>}
      </section>
      <SupportingIngredients />
      <section className="catalog-benefits" aria-labelledby="catalog-benefits-title">
        <div className="catalog-benefits-heading"><ChefHat size={68} strokeWidth={1.6} aria-hidden="true" /><h2 id="catalog-benefits-title"><Trans i18nKey="catalog.redesign.whyTitle" components={{ brand: <em /> }} /></h2></div>
        <article><BadgeCheck size={48} strokeWidth={1.5} aria-hidden="true" /><div><h3>{t('catalog.redesign.qualityTitle')}</h3><p>{t('catalog.redesign.qualityText')}</p></div></article>
        <article><UtensilsCrossed size={42} strokeWidth={1.5} aria-hidden="true" /><div><h3>{t('catalog.redesign.versatileTitle')}</h3><p>{t('catalog.redesign.versatileText')}</p></div></article>
        <article><FlaskConical size={42} strokeWidth={1.5} aria-hidden="true" /><div><h3>{t('catalog.redesign.innovationTitle')}</h3><p>{t('catalog.redesign.innovationText')}</p></div></article>
      </section>
    </div>
  </div>;
}
