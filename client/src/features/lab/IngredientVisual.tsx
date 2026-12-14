import { ProductImage } from '../products/ProductImage';
import type { LabIngredient } from './ingredients';
import { supportingIngredientImages } from './ingredientAssets';

const bottleAssets: Readonly<Record<string, string>> = {
  amba: 'amba.webp',
  barbecue: 'barbecue.webp',
  'hot-chili': 'hot-chili.webp',
  'hot-ketchup': 'hot-ketchup.webp',
  ketchup: 'regular-ketchup.webp',
  mayonnaise: 'real-mayonnaise.webp',
  mexicano: 'mexicano.webp',
  mustard: 'yellow-mustard.webp',
  'sweet-chili': 'sweet-chili.webp',
  'thousand-island': 'thousand-island.webp',
};

export function IngredientVisual({ingredient,large=false}:{ingredient:LabIngredient;large?:boolean}) {
  if (!ingredient.product && ingredient.nameKey) return <img className="supporting-visual supporting-ingredient-image" src={supportingIngredientImages[ingredient.nameKey]} alt="" loading={large?'eager':'lazy'} decoding="async" />;
  const asset = ingredient.product ? bottleAssets[ingredient.product.id] : undefined;
  if (asset) return <img src={`/assets/lab-redesign/bottles/${asset}`} alt="" loading={large?'eager':'lazy'} decoding="async" />;
  if (ingredient.product) return <ProductImage product={ingredient.product} loading={large?'eager':'lazy'} sizes={large?'220px':'110px'} />;
  return null;
}