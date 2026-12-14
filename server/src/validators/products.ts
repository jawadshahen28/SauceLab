import { z } from 'zod';
import { productCategories, stableId } from '@saucelab/shared';

export const productQuerySchema = z.object({ q: z.string().trim().max(200).default(''), category: z.enum(['all', ...productCategories]).default('all') }).strict();
export const productParamsSchema = z.object({ id: stableId }).strict();
