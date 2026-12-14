import { successResponseSchema, batchResponseSchema, recipeResponseSchema, recipesResponseSchema, type SaveRecipeInput, recipePatchSchema } from '@saucelab/shared';
import type { z } from 'zod';
import { apiRequest } from './api';
import { restoreSession } from './auth';
export const listRecipes = (signal?: AbortSignal) => apiRequest('/recipes', v => recipesResponseSchema.parse(v).data, { cache: 'no-store', ...(signal ? { signal } : {}) });
export const getRecipe = (id: string, signal?: AbortSignal) => apiRequest(`/recipes/${id}`, v => recipeResponseSchema.parse(v).data, { cache: 'no-store', ...(signal ? { signal } : {}) });
async function mutate(path: `/${string}`, method: string, body: unknown) { const session = await restoreSession(); if (!('user' in session))
    throw Error('Unauthenticated'); return apiRequest(path, v => recipeResponseSchema.parse(v).data, { method, headers: { 'X-CSRF-Token': session.csrfToken }, body: JSON.stringify(body) }); }
export const saveRecipe = (input: SaveRecipeInput) => mutate('/recipes', 'POST', input);
export const updateRecipe = (id: string, input: z.infer<typeof recipePatchSchema>) => mutate(`/recipes/${id}`, 'PATCH', input);
export const duplicateRecipe = (id: string) => mutate(`/recipes/${id}/duplicate`, 'POST', {});
export async function deleteRecipe(id: string) { const session = await restoreSession(); if (!('user' in session))
    throw Error('Unauthenticated'); return apiRequest(`/recipes/${id}`, v => successResponseSchema.parse(v), { method: 'DELETE', headers: { 'X-CSRF-Token': session.csrfToken }, body: '{}' }); }
export async function getBatch(id: string, grams: number) { const session = await restoreSession(); if (!('user' in session))
    throw Error('Unauthenticated'); return apiRequest(`/recipes/${id}/batch`, v => batchResponseSchema.parse(v).data, { method: 'POST', headers: { 'X-CSRF-Token': session.csrfToken }, body: JSON.stringify({ grams }) }); }
