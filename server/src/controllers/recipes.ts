import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { scaleRecipe, saveRecipeSchema, recipePatchSchema, savedRecipeSchema, type SavedRecipe } from '@saucelab/shared';
import type { RecipeRecord } from '../validators/records.js';
import { RecipeModel } from '../models/Recipe.js';
import { HttpError } from '../middleware/errors.js';
const invalid = () => new HttpError(400, 'INVALID_RECIPE', 'Invalid recipe');
function dto(r: RecipeRecord & {
    createdAt?: unknown;
    updatedAt?: unknown;
}): SavedRecipe {
    return savedRecipeSchema.parse({ id: r.recipeId, name: typeof r.name === 'string' ? r.name : r.name.en, description: r.description ?? '', scope: r.scope ?? 'personal', favorite: r.favorite ?? false, origin: r.origin, testingStatus: r.testingStatus, entries: r.components.map(c => ({ ingredientId: c.id, sourceType: c.kind === 'product' ? 'progress-product' : 'supporting-ingredient', grams: c.grams })), experimentIds: r.experimentIds, preparation: r.preparation, createdAt: new Date(r.createdAt as string).toISOString(), updatedAt: new Date(r.updatedAt as string).toISOString(), version: r.version });
}
export const recipes: RequestHandler = async (req, res) => {
    const ownerId = res.locals.auth.user.userId;
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    if (id && !z.uuid().safeParse(id).success)
        throw invalid();
    if (req.method === 'GET' && !id) {
        if (Object.keys(req.query).length)
            throw invalid();
        res.json({ data: (await RecipeModel.find({ ownerId }).sort({ updatedAt: -1 }).limit(500).maxTimeMS(3000)).map(r => dto(r.toObject())) });
        return;
    }
    if (req.method === 'POST' && !id) {
        const result = saveRecipeSchema.safeParse(req.body);
        if (!result.success)
            throw invalid();
        const input = result.data;
        if (input.scope === 'restaurant' && res.locals.auth.user.accountType !== 'restaurant')
            throw new HttpError(403, 'RESTAURANT_REQUIRED', 'Restaurant account required');
        if (await RecipeModel.countDocuments({ ownerId }).maxTimeMS(3000) >= 500)
            throw new HttpError(409, 'RECIPE_LIMIT', 'Recipe limit reached');
        const r = new RecipeModel({ recipeId: randomUUID(), ownerId, name: input.name, description: input.description, scope: input.scope, localSupporting: true, origin: 'user-created', components: input.entries.map(e => ({ id: e.ingredientId, kind: e.sourceType === 'progress-product' ? 'product' : 'ingredient', grams: e.grams })) });
        try {
            await r.save();
        }
        catch (e) {
            if (e instanceof Error && e.name === 'ValidationError')
                throw invalid();
            throw e;
        }
        res.status(201).json({ data: dto(r.toObject()) });
        return;
    }
    const r = await RecipeModel.findOne({ recipeId: id, ownerId }).maxTimeMS(3000);
    if (!r)
        throw new HttpError(404, 'RECIPE_NOT_FOUND', 'Recipe not found');
    if (req.path.endsWith('/batch')) {
        if (res.locals.auth.user.accountType !== 'restaurant')
            throw new HttpError(403, 'RESTAURANT_REQUIRED', 'Restaurant account required');
        const p = z.object({ grams: z.number().min(.01).max(1000000000).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < 1e-5) }).strict().safeParse(req.body);
        if (!p.success)
            throw invalid();
        const recipe = dto(r.toObject());
        res.json({ data: { recipe, entries: scaleRecipe(recipe.entries, p.data.grams), cost: null } });
        return;
    }
    if (req.method === 'GET') {
        res.json({ data: dto(r.toObject()) });
        return;
    }
    if (req.method === 'DELETE') {
        if (!z.object({}).strict().safeParse(req.body).success)
            throw invalid();
        await RecipeModel.deleteOne({ recipeId: id, ownerId });
        res.json({ data: { success: true } });
        return;
    }
    if (req.method === 'POST') {
        if (!z.object({}).strict().safeParse(req.body).success)
            throw invalid();
        if (await RecipeModel.countDocuments({ ownerId }) >= 500)
            throw new HttpError(409, 'RECIPE_LIMIT', 'Recipe limit reached');
        const copy = r.toObject();
        const duplicate = new RecipeModel({ ...copy, _id: undefined, __v: undefined, createdAt: undefined, updatedAt: undefined, recipeId: randomUUID(), favorite: false, version: 1, name: (typeof r.name === 'string' ? r.name : r.name.en).slice(0, 112) + ' (copy)' });
        await duplicate.save();
        res.status(201).json({ data: dto(duplicate.toObject()) });
        return;
    }
    const parsed = recipePatchSchema.safeParse(req.body);
    if (!parsed.success)
        throw invalid();
    if (parsed.data.scope === 'restaurant' && res.locals.auth.user.accountType !== 'restaurant')
        throw new HttpError(403, 'RESTAURANT_REQUIRED', 'Restaurant account required');
    Object.assign(r, parsed.data);
    r.version++;
    await r.save();
    res.json({ data: dto(r.toObject()) });
};
