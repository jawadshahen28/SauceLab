import { useTranslation } from 'react-i18next';
import { localized } from '@saucelab/shared';
import type { LabIngredient } from './ingredients';
export function useIngredientName() { const {t,i18n}=useTranslation();return (ingredient:LabIngredient)=>ingredient.product?localized(ingredient.product.names,i18n.resolvedLanguage):t(`catalog.ingredients.${ingredient.nameKey!}`); }
