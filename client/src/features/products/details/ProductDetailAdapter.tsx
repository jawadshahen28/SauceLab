import { ChartNoAxesColumnIncreasing, ChefHat, Info, Leaf, Package, TriangleAlert, Weight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { localized, type Product } from '../catalog';
import { useCatalog } from '../catalogContext';
import { ProductDetailVisual } from './ProductDetailVisual';
import { useProductDetailData } from './useProductDetailData';

export function ProductDetailAdapter({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const { products } = useCatalog();
  const data = useProductDetailData(product);
  const language = i18n.resolvedLanguage;
  const name = localized(product.names, language);
  const description = localized(product.descriptions, language);
  const usage = localized(product.suggestedUses, language);
  const category = t(`catalog.categories.${product.category}`);
  const weight = t('catalog.details.weightValue', {
    amount: new Intl.NumberFormat(language).format(product.netWeightGrams),
  });
  const related = products.filter(other => other.id !== product.id);
  const sharesPairing = (other: Product) => other.pairings.some(pair => product.pairings.includes(pair));
  related.sort((a, b) => Number(sharesPairing(b)) - Number(sharesPairing(a)));

  const tabs = [
    {
      label: t('catalog.details.about'), icon: Info,
      body: <>
        <dl className="pdv-facts">
          <div><Weight aria-hidden="true" /><dt>{t('catalog.details.weight')}</dt><dd>{weight}</dd></div>
          <div><Package aria-hidden="true" /><dt>{t('catalog.details.brand')}</dt><dd>{t('progress')}</dd></div>
        </dl>
        <div><h2>{t('catalog.details.overview')}</h2><p>{description} {usage}</p></div>
      </>,
    },
    {
      label: t('catalog.information.ingredients'), icon: Leaf,
      body: <div className="pd-ingredients information-grid">{data.ingredients ?? t('catalog.information.ingredientsUnavailable')}</div>,
    },
    {
      label: t('catalog.information.nutrition'), icon: ChartNoAxesColumnIncreasing,
      body: <div className="pd-nutrition">{data.nutrition ?? t('catalog.information.nutritionUnavailable')}</div>,
    },
    {
      label: t('catalog.details.uses'), icon: ChefHat,
      body: <div className="pd-usage">
        <h2>{t('catalog.suggestedUses')}</h2><p>{usage}</p>
        <h2>{t('catalog.suggestedPairings')}</h2>
        <p>{product.pairings.map(pair => t(`catalog.pairings.${pair}`)).join(' · ') || t('catalog.details.noPairings')}</p>
        <p className="pdv-note">{t('catalog.suggestionNotice')}</p>
      </div>,
    },
  ];

  const additional = <>
    <aside className="pd-allergens">
      <h2><TriangleAlert size={18} aria-hidden="true" />{t('catalog.information.allergens')}</h2>
      {data.allergens}
      <p className="pdv-note">{t('catalog.information.allergenNotice')}</p>
    </aside>
    <details className="pdv-record">
      <summary>{t('catalog.details.measurements')}</summary>
      <dl>
        <div className="pd-sensory-data"><dt>{t('catalog.details.flavor')}</dt>
          <dd>{data.sensory ?? t('catalog.information.sensoryUnavailable')}
            {product.sensoryProfile && <small>{product.sensoryProfile.source}</small>}
          </dd>
        </div>
        {(['ph', 'color', 'texture', 'price'] as const).map(key =>
          <div key={key} className={`pd-${key}`}>
            <dt>{t(`catalog.information.${key}`)}</dt>
            <dd>{data[key] ?? t(`catalog.information.${key}Unavailable`)}</dd>
          </div>)}
      </dl>
      <p className="pdv-note">{t('catalog.information.provenance')}</p>
    </details>
  </>;

  return <ProductDetailVisual key={product.id} product={product} name={name} category={category}
    description={description} dir={i18n.dir()}
    related={related} tabs={tabs} additional={additional} />;
}
