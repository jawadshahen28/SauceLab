import { findProductById, type Product } from './catalog.js';

export const LAB_PRODUCT_PARAM = 'product';
export const productLabPath = (product: Pick<Product, 'id'>) => `/lab?${new URLSearchParams({ [LAB_PRODUCT_PARAM]: product.id })}`;

export function readLabSelection(params: URLSearchParams, catalog?: readonly Product[]):
  | { status: 'none' }
  | { status: 'invalid' }
  | { status: 'selected'; product: Product } {
  const ids = params.getAll(LAB_PRODUCT_PARAM);
  if (ids.length === 0) return { status: 'none' };
  const product = ids.length === 1 && ids[0] ? findProductById(ids[0], catalog) : undefined;
  return product ? { status: 'selected', product } : { status: 'invalid' };
}
