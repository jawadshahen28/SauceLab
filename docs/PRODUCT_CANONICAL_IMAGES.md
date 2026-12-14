# Canonical listing/detail bottle images

December 14, 2026 follow-up to Prompt 016.7.

The mismatch came from two image paths: `CatalogCard` had a local Products-redesign bottle map, while the details hero used `ProductImage`, which selected older `product.images.main/card` assets. Sharing the ProductImage component alone did not match the listing's separate mapping.

`CanonicalProductImage.tsx` now owns the existing Products bottle map. Both CatalogCard and ProductDetailAdapter render that component. Each approved product resolves to one exact `/assets/products-redesign/bottles/*.webp` URL, without a competing srcset. The Products card source, intrinsic dimensions and decorative accessibility behavior remain the same. Details retains its localized accessible product name and eager loading. An unknown future product uses its catalog main image consistently in both views.

Changed application files:

- `client/src/features/products/CanonicalProductImage.tsx` (new shared component)
- `client/src/features/products/CatalogCard.tsx` (reuses shared component)
- `client/src/features/products/details/ProductDetailAdapter.tsx` (same component)

No artwork was replaced, generated or edited. Layout/CSS, metadata, translations, RTL, routes and Lab actions remain unchanged. Other existing uses of ProductImage are outside this listing/detail fix and are untouched.

`tests/product-details-polish.spec.ts` now reads each actual rendered card source, opens that card and asserts exact hero source equality, alongside the existing ten-product EN/AR/TR desktop/mobile, data and Lab navigation checks. This supersedes the earlier test's expectation of the catalog main image for details.

Verification executed:

- Root `npm run typecheck`, `npm run lint` (zero warnings) and `npm run build`: passed.
- `npx playwright test tests/product-details-polish.spec.ts --workers=1`: **5 passed in 2.2 minutes**, including all ten products in EN/AR/TR at desktop/mobile sizes, image equality, data/provenance and Lab navigation.
- Separate live MongoDB-backed browser run: **10/10 matching card/detail sources and Lab selections**, zero page errors and zero mutation requests. [Exact source URLs and results](PRODUCT_CANONICAL_IMAGE_BROWSER.json).
- Actual final screenshots inspected: [English desktop](screenshots/product-details/canonical-en-1440.png), [Arabic desktop](screenshots/product-details/canonical-ar-1672.png), [English mobile](screenshots/product-details/canonical-en-390.png), [Arabic mobile](screenshots/product-details/canonical-ar-390.png).
- Direct and proxied health checks returned the exact healthy API response. Both development servers remain running on 5173/5000.
