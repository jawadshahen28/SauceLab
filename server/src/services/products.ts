import { filterProducts } from '@saucelab/shared';
import type { z } from 'zod';
import { ProductModel, publicProduct } from '../models/Product.js';
import { databaseStatus } from '../config/database.js';
import { HttpError } from '../middleware/errors.js';
import type { productQuerySchema } from '../validators/products.js';

function requireDatabase() {
  if (databaseStatus() !== 'connected') throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'Product database is unavailable');
}
export async function listProducts(query: z.infer<typeof productQuerySchema>) {
  requireDatabase();
  let records;
  try { records = await ProductModel.find({ isActive: true }).sort({ catalogOrder: 1, productId: 1 }).maxTimeMS(3000).lean(); }
  catch { throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'Product database is temporarily unavailable'); }
  try {
    // The MVP catalog is small. Match normalized names in all languages identically
    // on client/server instead of interpolating user text into MongoDB operators.
    const all = records.map(publicProduct);
    const data = filterProducts(all, query.q, query.category);
    return { data, meta: { count: data.length, total: all.length, source: 'mongodb' as const } };
  } catch { throw new HttpError(503, 'PRODUCT_DATA_UNAVAILABLE', 'Product data is temporarily unavailable'); }
}
export async function getProduct(id: string) {
  requireDatabase();
  let record;
  try { record = await ProductModel.findOne({ productId: id, isActive: true }).maxTimeMS(3000).lean(); }
  catch { throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'Product data is temporarily unavailable'); }
  if (!record) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
  try { return { data: publicProduct(record), meta: { source: 'mongodb' as const } }; }
  catch { throw new HttpError(503, 'PRODUCT_DATA_UNAVAILABLE', 'Product data is temporarily unavailable'); }
}
