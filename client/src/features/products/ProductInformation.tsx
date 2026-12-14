import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Product } from './catalog';

export function ProductInformation({ product }: { product: Product }) {
  const { t, i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 });
  const list = (values: string[]) => new Intl.ListFormat(i18n.resolvedLanguage).format(values);
  const sensory = product.sensoryProfile;
  const nutrition = product.nutritionData ? <div className="product-nutrition-data">
    <p>{t('catalog.information.per100g')}</p>
    <ul>{([
      ['energyKcal', 'kcal'],
      ['proteinG', 'g'],
      ['carbohydratesG', 'g'],
      ['fatG', 'g'],
      ['sodiumMg', 'mg']
    ] as const).map(([key, unit]) => {
      const value = product.nutritionData!.values[key];
      const source = product.nutritionData!.fieldSources[key];
      return <li key={key}>
        <strong>{t(`catalog.information.nutrients.${key}`)}</strong>
        <span>{value === null ? t('catalog.information.valueUnknown') : `${format.format(value)} ${unit}`}</span>
        <small>{source.statuses.map((status) => t(`catalog.information.dataStatus.${status}`)).join(' · ')}</small>
      </li>;
    })}</ul>
    {product.nutritionData.original && product.nutritionData.original.basisGrams !== 100 && <div className="product-original-nutrition">
      <p>{t('catalog.information.originalLabelBasis', { amount: format.format(product.nutritionData.original.basisGrams) })}</p>
      <ul>{([
        ['energyKcal', 'kcal'],
        ['proteinG', 'g'],
        ['carbohydratesG', 'g'],
        ['fatG', 'g'],
        ['sodiumMg', 'mg']
      ] as const).map(([key, unit]) => {
        const value = product.nutritionData!.original!.values[key];
        return <li key={key}>{t(`catalog.information.nutrients.${key}`)}: {value === null ? t('catalog.information.valueUnknown') : `${format.format(value)} ${unit}`}</li>;
      })}</ul>
    </div>}
    <p className="product-data-disclaimer">{t('catalog.information.nutritionDisclaimer')}</p>
  </div> : product.nutrition === null ? null : `${t('catalog.information.per100g')}: ${product.nutrition.nutrients.map((entry) => `${entry.name}: ${format.format(entry.value)} ${entry.unit}`).join(' · ')}`;
  const ingredientData = product.ingredientLabels.status === 'unknown'
    ? product.ingredients === null ? null : <><p>{list(product.ingredients)}</p><small>{t('catalog.information.legacyIngredientSource')}</small></>
    : <>
      {product.ingredientLabels.labels.map((label) => <div className="product-ingredient-label" key={label.language}>
        <strong>{t(`catalog.information.labelLanguages.${label.language}`)}</strong>
        <ul>{label.items.map((item, index) => <li key={`${index}:${item}`}>{item}</li>)}</ul>
        <small>{label.source.statuses.map((status) => t(`catalog.information.dataStatus.${status}`)).join(' · ')}</small>
      </div>)}
      <p className="product-data-disclaimer">{product.ingredientLabels.status === 'conflicting_label' ? t('catalog.information.conflictingIngredients') : t('catalog.information.ingredientDisclaimer')}</p>
    </>;
  const allergenEvidence = product.ingredientLabels.allergenEvidence;
  const allergenData = <>
    <p>{product.allergens === null ? t('catalog.information.allergensUnavailable') : product.allergens.length ? list(product.allergens) : t('catalog.information.recordedEmpty')}</p>
    {allergenEvidence.map((evidence) => <p className="product-allergen-evidence" key={`${evidence.allergen}:${evidence.status}`}>
      {t(evidence.status === 'conflicting_label' ? 'catalog.information.conflictingMustard' : 'catalog.information.transcribedMustard')}
    </p>)}
  </>;
  const fields = [
    { key: 'ingredients', value: ingredientData },
    { key: 'nutrition', value: nutrition },
    { key: 'allergens', value: allergenData },
    { key: 'sensory', value: sensory === null ? null : `${t(sensory.kind === 'estimate' ? 'catalog.information.estimated' : 'catalog.information.humanRated')} · ${(['sweetness', 'saltiness', 'sourness', 'spiciness', 'creaminess'] as const).filter((key) => sensory[key] !== null).map((key) => `${t(`catalog.information.${key}`)}: ${format.format(sensory[key]!)} / 10`).join(' · ')}` },
    { key: 'price', value: product.price === null ? null : `${new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'currency', currency: product.price.currency }).format(product.price.amount)} · ${t(product.price.basis === 'per-kg' ? 'catalog.information.perKg' : 'catalog.information.perPackage')} · ${product.price.source}` },
    { key: 'ph', value: product.measuredPh === null ? null : `${format.format(product.measuredPh.value)} pH · ${product.measuredPh.method}` },
    { key: 'color', value: product.colorMeasurement === null ? null : `CIELAB: L ${format.format(product.colorMeasurement.l)}, a ${format.format(product.colorMeasurement.a)}, b ${format.format(product.colorMeasurement.b)} · ${product.colorMeasurement.instrument}` },
    { key: 'texture', value: product.textureObservations === null ? null : product.textureObservations.map((entry) => `${t(entry.kind === 'estimate' ? 'catalog.information.estimated' : 'catalog.information.observed')}: ${entry.description}`).join(' · ') }
  ] as const;
  return <section className="product-information" aria-labelledby="information-title"><div className="section-heading"><div><p className="eyebrow">{t('catalog.information.eyebrow')}</p><h2 id="information-title">{t('catalog.information.title')}</h2></div><span className="outlined-label">{t('catalog.information.status')}</span></div><p className="section-description">{t('catalog.information.provenance')}</p><dl className="information-grid">{fields.map(({ key, value }) => <div key={key}><dt>{t(`catalog.information.${key}`)}</dt><dd>{value ?? t(`catalog.information.${key}Unavailable`)}</dd></div>)}</dl><p className="allergen-note"><Info size={19} aria-hidden="true" />{t('catalog.information.allergenNotice')}</p></section>;
}
