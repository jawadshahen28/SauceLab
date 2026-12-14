# Product catalog and Lab handoff

Prompt 003 delivered About Progress and Products together. Prompt 004 adds MongoDB persistence and a read-only Product API; Prompt 005/005.1 add accounts/email verification; Prompt 006 now consumes the same live catalog in a functional local Interactive Lab. AI, pouring/stirring simulation and permanent recipes remain deferred.

## Single source of product data
`@saucelab/shared` now defines public Zod contracts and the canonical approved source in `shared/src/seed.ts`. `client/src/features/products/catalog.ts` is a thin adapter. A single CatalogProvider loads real API data into Home/hero, Products, details, About and Lab; the same canonical seed is only an explicitly labeled bundled fallback. Existing public IDs are preserved. They are domain identifiers, not MongoDB ObjectIds. Future storage may have a separate database ID; never silently change these public identifiers.

| Stable ID and current slug | Product | Browsing categories |
|---|---|---|
| mexicano | Mexicano Flavor | signature |
| barbecue | Original Barbecue Sauce | barbecue |
| hot-chili | Hot Chili Sauce | spicy |
| hot-ketchup | Hot Ketchup | ketchup, spicy |
| ketchup | Regular Ketchup | ketchup |
| amba | Amba Sauce | signature |
| mustard | Yellow Mustard | mustard |
| thousand-island | Thousand Island Dressing | creamy |
| sweet-chili | Sweet Chili Sauce | spicy |
| mayonnaise | Real Mayonnaise | creamy |

Categories organize browsing; they are editorial choices, not measured sensory results. A product may have multiple categories; its first category is the primary display category. `all` is a UI filter, not a product category. Hot Ketchup and Regular Ketchup remain distinct.

Each Product DTO includes stable ID/slug, brand, categories, packaging-verified net weight (380 g), original main/responsive image paths/dimensions, EN/AR/TR names/descriptions/suggestedUses maps, pairing IDs and source/verification records. Product text is no longer duplicated as UI translation keys. Database records store productId separately from private MongoDB _id; DTOs expose it as id. Prompt 009.4 adds product-specific `ingredientLabels` and `nutritionData`, including field-level provenance, source status, preserved barbecue original values and the separate conflicting Amba ingredient lists. Legacy `nutrition`, formal `allergens`, sensory measurements and price remain null when unknown; see [PRODUCT_NUTRITION.md](PRODUCT_NUTRITION.md) for what is supplied versus independently verified.

Identity is marked owner-provided; net weight owner-confirmed; culinary copy editorial; manufacturer metadata not provided. Descriptions explain name-based culinary styles only. Uses and pairings are suggestions, not manufacturer claims or lab results. Product details show supplied nutrition and ingredient information with source status, while unresolved values remain unknown. Ingredient mentions are not formal allergen declarations; missing allergen information does not imply allergen-free status. When packaging evidence arrives, update provenance together with the data. Estimates, human ratings, physical pH/color/texture and price bases are separate types, documented in DATABASE.md.

No product assets were reprocessed or replaced. `ProductImage.tsx` reuses existing transparent 800×1400 WebPs and 320×560 variants, with localized alt text and responsive loading. Asset authorization and credits remain in [ASSETS.md](ASSETS.md).

## Discovery and details routes
- `/products`: all ten products, result count, search, six category filters plus All Products, clear/reset actions and empty state.
- `/products?q=ketchup&category=spicy`: query and category combine; this example returns Hot Ketchup. Search and filter state is shareable/reloadable. Normal browser Back from details restores the prior catalog URL.
- Search indexes all three localized names and the brand, independent of the active UI language. Matching ignores case, combining accents/Arabic vowel marks and tatweel, and normalizes Turkish dotted/dotless I and common Arabic alef forms. Terms use literal matching, not user-supplied regular expressions.
- Query edits replace the current history entry to avoid a history entry per keystroke. Each event merges against the latest browser URL, avoiding stale render state when clearing and immediately typing. Unrecognized category codes safely display All Products.
- `/products/:productId` uses the existing route shape; the parameter resolves the product's slug. Dedicated pages support normal links, refresh, browser navigation, keyboard access, and localized titles. Unknown slugs show a localized missing-product state with a catalog link. No modal focus/scroll traps are needed.

## Stable Use in Lab contract
`client/src/features/products/labSelection.ts` owns the contract:

```text
/lab?product=hot-ketchup
```

`LAB_PRODUCT_PARAM` is `product`. `productLabPath(product)` produces the link from the typed product ID. `readLabSelection(URLSearchParams)` returns a discriminated result: `none`, `selected` with the resolved product, or `invalid`. Missing selection is valid; empty, unknown, or repeated product parameters are invalid. Neither raw URL text nor an arbitrary object becomes a product.

The current Lab consumes this unchanged stable-ID handoff, selects the original image/name and lets users explicitly choose grams before Add to Bowl. The link never auto-adds a quantity. The same API-backed catalog (or explicit offline preview) supplies the shelf/workbench/mixture; selection IDs survive refresh/language changes. Invalid/ambiguous links have localized recovery. The functional local mixture is a working browser draft, **not** a permanently saved recipe. Proposed supporting IDs are separate from Progress product IDs; no ingredient/recipe database writes occur. See INTERACTIVE_LAB.md for quantity/state/history/persistence contracts and future animation integration.

## Supporting ingredients and About content
Spices preview: paprika, black pepper, garlic powder, chili flakes, onion powder, dried oregano. Extra Ingredients preview: honey, lemon juice, vinegar, olive oil, fresh garlic, water. These are proposed candidates, not a finalized experimental catalog or Progress products. The sections use existing Lucide icons; no unsupported images or nonfunctional Add controls were added.

About Progress introduces the provided products and SauceLab's goals, with collection, current/planned capabilities, primary restaurant audience, personal audience, intended Türkiye marketing focus and working CTAs. Company history, founding dates, manufacturing information, certifications and contacts remain unprovided. The dedicated `about.company` locale content/section is the extension point for substantiated company information; update EN/AR/TR together and record the source before adding claims. No official partnership, demand, sales or distribution claims are made.

The conceptual Products reference was visible in chat; no standalone reference file was provided in the attachment directory. Suggested archive destination: `references/designs/products-reference.png`. Its layout inspired real components, never a screenshot background. Progress branding remains local-preview-only; public use requires approval and no deployment was performed.

## Product API and database-backed source

See [API.md](API.md) for GET /api/products, GET /api/products/:id, q/category validation, response counts and safe errors. All successful product API responses have meta.source mongodb and come from database reads. The browser shares the full response through CatalogProvider; its own immediate filtering uses the same function as the API. Loading/fallback/empty/database source states and retry are localized, and a successful empty database remains empty. Invalid/unknown product behavior and the selected ID survive language/navigation exactly as before.

Root npm run db:seed validates the canonical records and insert-only upserts the ten approved IDs. Existing values/other records are never overwritten or deleted. No ingredients/users/recipes/experiments are seeded. Live Atlas verification on December 7, 2026 inserted all ten approved products into `saucelab`; read-only checks confirmed no duplicate IDs/slugs and the frontend used the real API. A temporary process-only correction removes a duplicated variable prefix from the owner's configuration; the `.env` file remains untouched. Models, units, sources, setup and future AI access are in [DATABASE.md](DATABASE.md). Final browser results are in PROJECT_CONTEXT.md.
