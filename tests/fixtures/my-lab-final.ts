import { seedProducts, type SavedRecipe } from '@saucelab/shared';
import type { Page } from '@playwright/test';
export const thumbnailRecipes: SavedRecipe[] = [
  ['Creamy fixture', 'mayonnaise'], ['Red fixture', 'hot-chili'], ['Dark fixture', 'barbecue'], ['Yellow fixture', 'mustard'], ['Orange fixture', 'thousand-island'], ['Unavailable fixture', 'legacy-unknown']
].map(([name, ingredientId], index) => ({ id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`, name: name!, description: 'Isolated thumbnail fixture only', scope: 'restaurant', entries: ingredientId === 'thousand-island' ? [{ ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 20 }, { ingredientId: 'hot-chili', sourceType: 'progress-product', grams: 80 }] : [{ ingredientId: ingredientId!, sourceType: 'progress-product', grams: 100 }], favorite: index === 0, origin: 'user-created', testingStatus: 'untested', experimentIds: [], preparation: [], createdAt: '2026-12-12T10:00:00.000Z', updatedAt: '2026-12-12T10:00:00.000Z', version: 1 }));
export async function fixtureMyLab(page: Page, language = 'en') {
  let recipes = structuredClone(thumbnailRecipes);
  const requests: string[] = [];
  await page.addInitScript(lang => localStorage.setItem('saucelab.language', lang), language);
  await page.route('**/api/**', route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    requests.push(request.method() + ' ' + path);
    if (path === '/api/products') return route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } });
    if (path === '/api/auth/me') return route.fulfill({ json: { data: { user: { id: 'isolated-my-lab-owner', name: 'Visual Fixture', email: 'fixture@example.invalid', accountType: 'restaurant', preferredLanguage: language, restaurant: { businessName: 'Test Kitchen', businessType: 'Restaurant', country: 'Test', city: null }, emailVerified: true, emailVerifiedAt: '2026-12-12T10:00:00.000Z' }, csrfToken: 'a'.repeat(43) } } });
    if (path === '/api/recipes' && request.method() === 'GET') return route.fulfill({ json: { data: recipes } });
    const id = path.split('/')[3], recipe = recipes.find(r => r.id === id);
    if (recipe && path.endsWith('/duplicate')) { const duplicate = { ...structuredClone(recipe), id: '10000000-0000-4000-8000-000000000099', name: recipe.name + ' copy' }; recipes.push(duplicate); return route.fulfill({ json: { data: duplicate } }); }
    if (recipe && request.method() === 'PATCH') { Object.assign(recipe, request.postDataJSON(), { version: recipe.version + 1 }); return route.fulfill({ json: { data: recipe } }); }
    return route.fulfill({ status: 503, json: { error: { code: 'ISOLATED_TEST_ONLY' } } });
  });
  return { requests, replaceEntries: (index: number, entries: SavedRecipe['entries']) => { recipes = recipes.map((r, i) => i === index ? { ...r, entries, version: r.version + 1 } : r); } };
}
