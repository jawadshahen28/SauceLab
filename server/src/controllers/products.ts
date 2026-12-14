import type { RequestHandler } from 'express';
import { productQuerySchema, productParamsSchema } from '../validators/products.js';
import { HttpError } from '../middleware/errors.js';
import { listProducts, getProduct } from '../services/products.js';
import { databaseReadiness } from '../config/database.js';

export const getReadiness: RequestHandler = async (_req, res) => {
  const database = await databaseReadiness();
  res.setHeader('Cache-Control', 'no-store');
  res.status(database === 'connected' ? 200 : 503).json({ status: database === 'connected' ? 'ready' : 'not_ready', service: 'SauceLab API', database: { status: database } });
};
export const getProducts: RequestHandler = async (req, res) => {
  const result = productQuerySchema.safeParse(req.query);
  if (!result.success) throw new HttpError(400, 'INVALID_QUERY', 'Invalid product search or category');
  res.setHeader('Cache-Control', 'no-store');
  res.json(await listProducts(result.data));
};
export const getProductById: RequestHandler = async (req, res) => {
  const result = productParamsSchema.safeParse(req.params);
  if (!result.success) throw new HttpError(400, 'INVALID_PRODUCT_ID', 'Invalid product ID');
  res.setHeader('Cache-Control', 'no-store');
  res.json(await getProduct(result.data.id));
};
