/**
 * Parses a CSS duration token string into milliseconds.
 * Handles both `ms` and `s` units because CSS minifiers (LightningCSS / esbuild)
 * shorten values like `1500ms` → `1.5s` and `150ms` → `.15s`.
 */
export function parseCssDurationMs(raw: string, fallback: number): number {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return fallback;
  const value = parseFloat(trimmed);
  if (!Number.isFinite(value)) return fallback;
  if (trimmed.endsWith('ms')) return value;
  if (trimmed.endsWith('s')) return value * 1000;
  return value;
}

export function readCssMs(
  name: string,
  fallback: number,
  el: Element = document.documentElement,
): number {
  return parseCssDurationMs(getComputedStyle(el).getPropertyValue(name), fallback);
}

export function readCssNumber(
  name: string,
  fallback: number,
  el: Element = document.documentElement,
): number {
  const value = parseFloat(getComputedStyle(el).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}
