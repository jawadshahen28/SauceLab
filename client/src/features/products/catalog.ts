// Static data is an explicit offline fallback, shared with the insert-only seed.
import { seedProducts, productCategories, type Product } from '@saucelab/shared';
export { productCategories, localized, type Product, type ProductId, type ProductCategory, type Pairing } from '@saucelab/shared';
export const products = seedProducts;
export const findProductById = (id: string, catalog: readonly Product[] = seedProducts) => catalog.find((product) => product.id === id);
export const findProductBySlug = (slug: string, catalog: readonly Product[] = seedProducts) => catalog.find((product) => product.slug === slug);
export const productDetailsPath = (product: Product) => '/products/' + product.slug;
export function isProductCategory(value: string | null): value is Product['category'] { return productCategories.some((category) => category === value); }
