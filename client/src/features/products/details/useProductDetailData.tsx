import { useTranslation } from 'react-i18next';
import type { Product } from '../catalog';

export function useProductDetailData(product: Product) {
  const { t, i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 });
  const list = (values: string[]) => new Intl.ListFormat(i18n.resolvedLanguage).format(values);
  const sensory = product.sensoryProfile;
  const commonNutritionSource=product.nutritionData&&new Set(Object.values(product.nutritionData.fieldSources).map(source=>JSON.stringify(source.statuses))).size===1?product.nutritionData.fieldSources.energyKcal.statuses:null;
  const nutrition = product.nutritionData ? <div className="product-nutrition-data">
    <p>{t('catalog.information.per100g')}</p>
    {commonNutritionSource&&<small className="pd-nutrition-source">{commonNutritionSource.map(status=>t(`catalog.information.dataStatus.${status}`)).join(' · ')}</small>}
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
        <span dir="ltr">{value === null ? t('catalog.information.valueUnknown') : `${format.format(value)} ${unit}`}</span>
        <small className={commonNutritionSource?'sr-only':undefined}>{source.statuses.map((status) => t(`catalog.information.dataStatus.${status}`)).join(' · ')}</small>
      </li>;
    })}</ul>
    {product.nutritionData.original && product.nutritionData.original.basisGrams !== 100 && <details className="product-original-nutrition"><summary>{t('catalog.information.originalLabelBasis', { amount: format.format(product.nutritionData.original.basisGrams) })}</summary>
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
    </details>}
    <details className="pd-data-notes"><summary>{t('catalog.details.dataNotes')}</summary><p className="product-data-disclaimer">{t('catalog.information.nutritionDisclaimer')}</p></details>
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
  return {ingredients:ingredientData,nutrition,allergens:allergenData,sensory:fields[3].value,price:fields[4].value,ph:fields[5].value,color:fields[6].value,texture:fields[7].value};
}
