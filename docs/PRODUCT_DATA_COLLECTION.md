# Product data collection — pending

**Open requirement; not completed.** Clear back-label photographs for the ten Progress products remain outstanding. Prompt 009.4 supplied nutrition values and several ingredient lists, which are recorded with explicit provenance in [PRODUCT_NUTRITION.md](PRODUCT_NUTRITION.md); they have not been independently checked against current packaging. Front photographs and the owner's 380 g package-weight confirmation do not establish the supplied label data, allergen declarations or market/formulation. Development uses the supplied values only with their stated status.

| Approved product, catalog order | Clear back-label photos | Prompt 009.4 data status |
|---|---|---|
| Mexicano Flavor | Pending | Nutrition and ingredients supplied; label verification pending |
| Original Barbecue Sauce | Pending | Per-35 g nutrition and ingredients supplied; normalized values retain original basis |
| Hot Chili Sauce | Pending | Ingredients unknown; nutrition is illustrative demo estimate only |
| Hot Ketchup | Pending | Ingredients unknown; nutrition is illustrative demo estimate only |
| Regular Ketchup | Pending | Nutrition and ingredients supplied; label verification pending |
| Amba Sauce | Pending | Nutrition supplied; Arabic and English ingredient lists conflict and remain separate |
| Yellow Mustard | Pending | Nutrition and ingredients supplied; energy requires review |
| Thousand Island Dressing | Pending | Nutrition and ingredients supplied; label verification pending |
| Sweet Chili Sauce | Pending | Nutrition and ingredients supplied; label verification pending |
| Real Mayonnaise | Pending | Nutrition and ingredients supplied; protein is unknown |

Photograph each complete back label, sharply and without glare. Include additional panels when information wraps around the package. Associate each image with the stable catalog ID, market/country, product version, date and any visible formulation/batch identifier. Preserve originals under `assets-source/sauces/`; do not replace existing photos. Compare every supplied/transcribed value against the matching current package before changing its status to independently verified. An illegible or absent field stays unknown; never resolve the Amba conflict by merging lists.

Collect, where available:

- Complete ingredient list and nutrition facts, including declared basis/units.
- Declared contains, declared may contain and any preparation-related allergen statements, kept separately.
- Net weight, storage instructions, manufacturer information and relevant preparation instructions.
- Product version and market-specific formulation. Never assume one market's label applies to another.

Collect separately from label data:

- Actual purchase price, currency, package weight, source/receipt and purchase date. Current optional Lab prices are user-entered and visit-local.
- Documented sensory evaluation scores, evaluator count, procedure and date.
- Exact real mixture compositions, preparation protocol, experiment evidence and outcomes.
- Measured physical properties, instrument/method, units and measurement date when available.

There are no independently verified manufacturer allergen declarations, nutrition labels, prices, chemical composition, pH, viscosity or Scoville values. Product names must never be used to infer confirmed allergens. Prompt 009.4 explicitly lists mustard in three supplied ingredient lists and in the English Amba list; this is ingredient evidence only, not a formal contains/may-contain declaration. Confirmed existing package weight is 380 g; label-photo verification remains pending. Public branding permission is a separate open requirement.

When evidence arrives, replace only the supported analytical fields with versioned source references and keep other fields provisional/unknown. Do not overwrite verified data with heuristic estimates. See [FLAVOR_ENGINE.md](FLAVOR_ENGINE.md) and [DATABASE.md](DATABASE.md).
