import { productListResponseSchema, productResponseSchema } from '@saucelab/shared';
import { apiRequest, ApiError } from './api';

export const fetchProducts = (signal: AbortSignal) => apiRequest('/products', (value) => {
  const result = productListResponseSchema.safeParse(value);
  if (!result.success) throw new ApiError('INVALID_RESPONSE');
  return result.data;
}, { signal, cache: 'no-store' });

export const fetchProduct = (id: string, signal: AbortSignal) => apiRequest(`/products/${encodeURIComponent(id)}`, (value) => {
  const result = productResponseSchema.safeParse(value);
  if (!result.success) throw new ApiError('INVALID_RESPONSE');
  return result.data;
}, { signal, cache: 'no-store' });
