/** The logo's shapes (docs/DESIGN.md Logo): an orbit of ticks, open at the right like a C, with the planet in the opening.
 *  One source for the page (src/ui/Mark.tsx) and the icon files (scripts/logo.mjs). On a 96-unit square. */
const at = (r: number, deg: number) => [48 + r * Math.sin((deg * Math.PI) / 180), 48 - r * Math.cos((deg * Math.PI) / 180)].map((v) => +v.toFixed(2)).join(" ");

const OPENING = 76, GAPS = 54; // degrees, even about the planet; the gaps between ticks
const ticks = (long: boolean) => Array.from({ length: GAPS + 1 }, (_, i) => i)
  .filter((i) => (i % 6 === 0) === long)
  .map((i) => 90 + OPENING / 2 + (i * (360 - OPENING)) / GAPS)
  .map((a) => `M${at(long ? 29 : 34, a)}L${at(44, a)}`).join("");

/** From about 40 px up. */
export const FULL = { short: { d: ticks(false), width: 1.4 }, long: { d: ticks(true), width: 2 }, planet: { cx: 86, cy: 48, r: 8 } };
/** Under that the ticks run together, so the orbit is a plain stroke. The icon files use it at every size. */
export const SMALL = { orbit: { d: `M${at(36, 134)}A36 36 0 1 1 ${at(36, 46)}`, width: 11 }, planet: { cx: 85, cy: 48, r: 11 } };
