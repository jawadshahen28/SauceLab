import { CircleDot, Droplets } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { proposedSupportingIngredients } from '../lab/ingredients';
import { supportingIngredientImages } from '../lab/ingredientAssets';

const groups = [
  { key: 'spices', icon: CircleDot, category: 'spice' },
  { key: 'extras', icon: Droplets, category: 'extra-ingredient' }
] as const;

export function SupportingIngredients() {
  const { t } = useTranslation();
  return <section className="supporting-section" aria-labelledby="supporting-title"><div className="supporting-grid">{groups.map(({ key, icon: Icon, category }) => {
    const items = proposedSupportingIngredients.filter((item) => item.category === category);
    return <article key={key} className={`supporting-panel supporting-${key}`}>
      <div className="supporting-panel-heading"><Icon size={31} strokeWidth={1.5} aria-hidden="true" /><div><h2 id={key === 'spices' ? 'supporting-title' : undefined}>{t(`catalog.supporting.${key}.title`)}</h2><p>{t(`catalog.supporting.${key}.description`)}</p></div></div>
      <div className="supporting-tiles">{items.map((item) => {
        return <div className="supporting-tile" key={item.id}><img src={supportingIngredientImages[item.nameKey]} alt="" loading="lazy" /><span>{t(`catalog.ingredients.${item.nameKey}`)}</span></div>;
      })}</div>
    </article>;
  })}</div></section>;
}
