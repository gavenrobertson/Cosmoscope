/** A duration token in milliseconds. The build's minifier writes 1400ms as 1.4s, so the unit is read, never assumed. */
export function cssMs(name: string, fallback = 0) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(), n = parseFloat(v);
  return Number.isFinite(n) ? n * (/[\d.]ms$/.test(v) ? 1 : 1000) : fallback;
}
