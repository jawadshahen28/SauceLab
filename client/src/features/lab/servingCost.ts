import { analyzeCost, ingredientKey, normalizeQuantityInput, packagePriceSchema, priceInputSchema, restaurantCalculation, totalWeightUnits, userPriceRecord, type MixtureEntry, type PriceInput } from '@saucelab/shared';

export const servingCurrencies = ['TRY', 'ILS', 'USD'] as const;
export type ServingCurrency = typeof servingCurrencies[number];
export type PackageInput = { price: string; weight: string; unit: 'g' | 'kg' };
export function purchaseAmount(input: string) {
  const value = normalizeQuantityInput(input);
  return packagePriceSchema.safeParse(value).success ? value : null;
}
/** Convert decimal package units before passing them to the unchanged engine. */
export function packageGrams(input: string, unit: 'g' | 'kg') {
  const value = normalizeQuantityInput(input);
  if (!/^\d+(?:\.\d{1,5})?$/.test(value)) return null;
  const [whole, part = ''] = value.split('.');
  const numerator = BigInt(whole! + part) * (unit === 'kg' ? 100000n : 100n);
  const denominator = 10n ** BigInt(part.length);
  if (numerator % denominator) return null;
  const units = numerator / denominator;
  return units > 0n && units <= 100000000000n ? Number(units) / 100 : null;
}
export function quoteFromInput(entry: MixtureEntry, input: PackageInput, currency: ServingCurrency) {
  const parsed = priceInputSchema.safeParse({ ingredientId: entry.ingredientId, sourceType: entry.sourceType, packagePrice: purchaseAmount(input.price), packageGrams: packageGrams(input.weight, input.unit), currency });
  return parsed.success ? parsed.data : null;
}
type Fraction = { n: bigint; d: bigint };
const add = (a: Fraction, b: Fraction): Fraction => ({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
const display = ({ n, d }: Fraction) => { const minor = (n * 200n + d) / (2n * d); return `${minor / 100n}.${(minor % 100n).toString().padStart(2, '0')}`; };
/** Compose a serving and optional cup charge using the engine's exact rates.
 * Never scale rounded money or round ingredient and packaging costs before adding.
 */
export function servingCost(entries: readonly MixtureEntry[], prices: readonly PriceInput[], currency: ServingCurrency, serving: string, packaging: string) {
  const servingGrams = packageGrams(serving, 'g');
  const packagingAmount = packaging.trim() ? purchaseAmount(packaging) : null;
  const validPackaging = !packaging.trim() || packagingAmount !== null;
  const quotes = prices.filter(price => price.currency === currency && entries.some(entry => ingredientKey(entry) === ingredientKey(price)));
  const cost = analyzeCost(entries, quotes.map(userPriceRecord));
  const ready = entries.length > 0 && cost.status === 'complete' && servingGrams !== null && validPackaging;
  if (!ready) return { ready: false as const, missing: cost.missing.length, servingGrams, validPackaging, total: null, sauce: null, per100: null, perKg: null, packagingAmount };
  const batch = restaurantCalculation(entries, quotes, { batchGrams: 1000, servingGrams, servings: 1, dailyOrders: 0, days: 1 });
  const sum = cost.items.reduce((s, item) => add(s, { n: BigInt(item.costPerGram.numerator) * BigInt(Math.round(item.grams * 100)), d: BigInt(item.costPerGram.denominator) * 100n }), { n: 0n, d: 1n });
  const sauce = { n: sum.n * BigInt(Math.round(servingGrams * 100)), d: sum.d * BigInt(totalWeightUnits(entries)) };
  const [whole, fraction = ''] = (packagingAmount ?? '0').split('.');
  const cup = { n: BigInt(whole! + fraction), d: 10n ** BigInt(fraction.length) };
  return { ready: true as const, missing: 0, servingGrams, validPackaging, total: display(add(sauce, cup)), sauce: batch.perServing!, per100: batch.per100!, perKg: batch.perKg!, packagingAmount };
}
