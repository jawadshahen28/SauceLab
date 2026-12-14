/** Round presentation only; the engine result and the meter retain full precision. */
export function formatFlavorScore(value: number | null, language = 'en') {
  return value === null ? '—' : new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value);
}
