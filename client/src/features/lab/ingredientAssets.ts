import type { SupportingName } from '@saucelab/shared';

/** One approved cutout per existing ingredient; shared by catalog and Lab visuals. */
export const supportingIngredientImages: Readonly<Record<SupportingName, string>> = {
  paprika: '/assets/ingredients/paprika.webp',
  blackPepper: '/assets/ingredients/black_pepper.webp',
  garlicPowder: '/assets/ingredients/garlic_powder.webp',
  chiliFlakes: '/assets/ingredients/chili_flakes.webp',
  onionPowder: '/assets/ingredients/onion_powder.webp',
  oregano: '/assets/ingredients/dried_oregano.webp',
  honey: '/assets/ingredients/honey.webp',
  lemonJuice: '/assets/ingredients/lemon_juice.webp',
  vinegar: '/assets/ingredients/vinegar.webp',
  oliveOil: '/assets/ingredients/olive_oil.webp',
  freshGarlic: '/assets/ingredients/fresh_garlic.webp',
  water: '/assets/ingredients/water.webp',
};
