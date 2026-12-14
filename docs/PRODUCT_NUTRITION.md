# Product label data and nutrition engine v1

## Evidence boundary

Prompt 009.4 supplied the values and ingredient lists below. They are stored in the shared catalog with field-level statuses and notes, but have **not** been independently checked against clear photographs of current back labels, a market/formulation, or manufacturer records. `label_transcribed` therefore means transcribed from the user-supplied dataset, not independently verified. Do not present these values as confirmed current manufacturer specifications.

The canonical stable product IDs and catalog order are unchanged. Existing images, localized product names/descriptions, legacy `nutrition`, formal `allergens`, sensory profiles, and physical measurements are separate. Missing values remain `null`, never zero.

## Nutrition values per 100 g

Order: energy (kcal), protein (g), carbohydrates (g), fat (g), sodium (mg).

| Product ID | Energy | Protein | Carbohydrates | Fat | Sodium | Field status |
|---|---:|---:|---:|---:|---:|---|
| `mexicano` | 110 | 1.6 | 26 | 0 | 1083 | Supplied label dataset; photo confirmation pending |
| `barbecue` | 900/7 (128.571428…) | 0 | 200/7 (28.571428…) | 0 | 5200/7 (742.857142…) | Original values are per 35 g; normalized programmatically |
| `hot-chili` | 65 | 1 | 14 | 0.5 | 900 | Illustrative demo estimate only |
| `hot-ketchup` | 115 | 1.5 | 27 | 0 | 800 | Illustrative demo estimate only |
| `ketchup` | 115 | 1.5 | 27.7 | 0 | 740 | Supplied label dataset; photo confirmation pending |
| `amba` | 240 | 0.31 | 59.4 | 0.27 | 20 | Supplied label dataset; photo confirmation pending |
| `mustard` | 13* | 1.6 | 13.1 | 1.6 | 2654 | Energy retained for review; excluded from totals |
| `thousand-island` | 321 | 0.6 | 13.4 | 29.4 | 350 | Supplied label dataset; photo confirmation pending |
| `sweet-chili` | 62 | 1.1 | 13 | 0.9 | 570 | Supplied label dataset; photo confirmation pending |
| `mayonnaise` | 608.8 | `null` | 4.56 | 65.3 | 480 | Supplied label dataset; protein not supplied |

`*` Yellow Mustard's supplied energy is flagged `requires_review` because it is inconsistent with the supplied macronutrients. The value is preserved as evidence but does not contribute to any total until confirmed. The other supplied nutrients remain available with their own field provenance.

### Barbecue serving normalization

The source values are preserved as energy 45 kcal, protein 0 g, carbohydrates 10 g, fat 0 g and sodium 260 mg per 35 g. Each stored per-100-g value is calculated as `originalValue × 100 / 35`; the stored original snapshot retains `basisGrams: 35`. Calculations use the unrounded normalized values; rounded display output does not replace the source values.

## Ingredient labels and unresolved differences

Supplied lists are preserved as individual items in their stated order. They are not translated into manufacturer-verified declarations.

- `mexicano`: Tomatoes, water, vinegar, pepper, sugar, onion, garlic, sodium carbonate, mixed spices, sodium benzoate.
- `barbecue`: Water, tomato concentrate, salt, modified starch (E1422), dry onion, garlic, spices, acidity regulator, food coloring (E150D), stabilizers, preservatives (E200).
- `ketchup`: Tomato concentrate, water, sugar, salt, vinegar, spices, starch.
- `mustard`: Mustard, water, sugar, salt, vegetable stabilizer, preservatives.
- `thousand-island`: Vegetable oils, water, vinegar, sugar, starch, salt, vegetable stabilizer (E412), citric acid, mustard, spices, tomato paste, antioxidant (E385).
- `sweet-chili`: Sugar, water, starch, pepper, vinegar, acidity regulator, garlic, plant stabilizers, natural flavors, preservatives.
- `mayonnaise`: Vegetable oil, water, vinegar, sugar, starch, salt, vegetable stabilizer (E412), citric acid, mustard, preservatives (E202, E211), antioxidant (E385).
- `amba`, Arabic list: بهارات العمبة، حلبة، ملح ليمون، ملح كركم، مواد حافظة.
- `amba`, English list: Vegetable oil, water, vinegar, sugar, salt, vegetable stabilizer (E412), stearic acid, mustard, preservatives (E202, E211), antioxidant (E305).
- `hot-chili` and `hot-ketchup`: ingredient labels were not supplied; ingredient information remains unknown. Hot Chili is not the Red Hot product.

The Amba lists conflict and are retained separately with `conflicting_label` and `requires_review` source status. The English list names mustard while the supplied Arabic list differs; the product detail and Lab show a precautionary mustard warning. Do not merge the lists or imply either is the confirmed current formulation.

## Allergen evidence

Formal product `contains` and `may contain` declarations remain unknown for all products. Explicitly naming mustard in an ingredient list is evidence about that transcription, not a formal allergen declaration. The supplied data names mustard for Yellow Mustard, Thousand Island Dressing and Real Mayonnaise. Amba's English list names mustard but conflicts with its Arabic list, so it receives a separate precautionary warning. No egg, soy, gluten, dairy, or cross-contamination declaration is inferred. Missing allergen information never means allergen-free; SauceLab makes no allergy-safety guarantee.

## Deterministic nutrition engine

The pure shared `analyzeNutrition` calculation uses committed mixture entries and product nutrition field provenance:

```text
ingredient contribution = grams used / 100 × value per 100 g
recipe subtotal = sum of eligible ingredient contributions
per 100 g mixture = recipe subtotal × 100 / actual mixture grams
serving amount = recipe subtotal × serving grams / actual mixture grams
batch amount = recipe subtotal × requested batch grams / actual mixture grams
```

Amounts are rounded to two decimal places for output. Recipe mass and source coverage use the existing integer hundredth-gram quantity arithmetic. Each nutrient independently reports label, demo-estimate, unknown and review-required mass coverage. Incomplete data shows a known subtotal and its coverage, never a falsely complete total. A complete label total is populated only when all mixture mass has eligible supplied label data for that nutrient.

Default mode excludes `illustrative_estimate` values. The user may explicitly enable demo-estimate mode; its totals and coverage remain visibly distinct and are never described as manufacturer-verified. Unknown mayonnaise protein and unrecorded supporting-ingredient nutrition remain unknown. Review-required values are retained in the review list but excluded from sums. An empty mixture has no fabricated zero-valued nutrient results.

Nutrition is independent of the sensory heuristic engine. Carbohydrates are not treated as sugar; sodium is not used as a saltiness score; fat is not used as a creaminess measurement. Nutrition adds no inferred pH, Scoville units, viscosity, sugar quantity or physical measurement. Mixing changes presentation metadata only, not committed quantities or nutrition.

## Product API and database migration

The strict shared Product contract adds product-only `ingredientLabels` and `nutritionData`, leaving the legacy supporting-Ingredient nutrition schema unchanged. Catalog API responses and the offline catalog use the same canonical approved data. Product details display per-nutrient provenance, unknown values, original barbecue values, conflicting Amba labels and explicit warnings. The Lab analysis panel calculates recipe, per-100-g, serving and restaurant batch quantities from current committed grams and updates after composition/history changes.

The insert-only `npm run db:seed` remains non-destructive and will not update existing product records. For an existing database, first run the explicit dry-run preview:

```powershell
npm run db:migrate-product-data -w server
```

It reads only the ten approved product IDs, fails if one is absent, and prints each proposed payload and the target fields without writes. The update mode is explicitly opt-in:

```powershell
npm run db:migrate-product-data -w server -- --apply
```

Only `ingredients`, `ingredientLabels`, `nutritionData` and `updatedAt` are targeted on the ten approved Product records. No products are inserted/deleted; images, translations, formal allergen fields and unrelated records/collections are untouched. The migration is tested against fresh isolated MongoDB, including preview immutability, preservation checks and idempotent rerun. Do not apply it to Atlas until the full dry-run payload has been reviewed and authorized.

### Current rollout status

On December 11, 2026, preflight verified target database `saucelab`, exactly ten active approved products and ten unique existing IDs. Before applying, all ten full raw Product records were saved to [saucelab-products-before-prompt0094-2026-12-10T22-59-15-658Z.ejson](../.cache/product-record-backups/saucelab-products-before-prompt0094-2026-12-10T22-59-15-658Z.ejson). Its BSON Extended JSON round trip and every record/field were verified against the unchanged live records.

The fresh dry run reported 10 approved, 10 proposed updates, 0 updated and 0 unchanged. With explicit owner authorization, `--apply` then updated all ten existing Product records and no other collection. The public Product API returned exactly ten unique active IDs with all data provenance and uncertainty fields intact. A live Interactive Lab check of 50 g Real Mayonnaise + 50 g Regular Ketchup returned 100 g, 361.9 kcal, 16.13 g carbohydrates, 32.65 g fat, 610 mg sodium and partial protein (0.75 g known; 50% unknown); the guest draft was reset after verification. The subsequent dry run reported 10 approved, 0 updates, 0 updated and 10 unchanged. No users, recipes, other databases, auth, credentials or environment files were modified.

## Remaining collection work

Back-label photographs and independent transcription checks remain pending for all ten products. Market/formulation/version, official allergen declarations, current ingredient/nutrition statements, purchase prices, real experiments, sensory evaluations and measured physical properties remain open evidence tasks. See [PRODUCT_DATA_COLLECTION.md](PRODUCT_DATA_COLLECTION.md) for the full checklist.
