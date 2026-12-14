import { gramsToUnits, ingredientKey, type MixtureEntry } from './mixture.js';

const linear = (channel: number) => channel <= .04045 ? channel / 12.92 : Math.pow((channel + .055) / 1.055, 2.4);
const srgb = (channel: number) => channel <= .0031308 ? channel * 12.92 : 1.055 * Math.pow(channel, 1 / 2.4) - .055;
/** Weight-based linear-light sRGB interpolation. An artistic estimate, not pigment mixing. */
export function estimateVisualColor(entries: readonly MixtureEntry[], colors: ReadonlyMap<string, string>) {
  const amounts = new Map<string, number>();
  for (const entry of entries) amounts.set(ingredientKey(entry), (amounts.get(ingredientKey(entry)) ?? 0) + gramsToUnits(entry.grams));
  const channels = [0, 0, 0]; let known = 0, total = 0; const unknown: string[] = [];
  for (const [key, amount] of [...amounts].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    total += amount;
    const color = colors.get(key);
    if (!color || !/^#[0-9a-f]{6}$/i.test(color)) { unknown.push(key); continue; }
    known += amount;
    for (let index = 0; index < 3; index++) channels[index]! += linear(parseInt(color.slice(1 + index * 2, 3 + index * 2), 16) / 255) * amount;
  }
  return { color: known ? '#' + channels.map((value) => Math.round(Math.max(0, Math.min(1, srgb(value / known))) * 255).toString(16).padStart(2, '0')).join('') : null,
    unknown, coverage: total ? known / total : 0 };
}
