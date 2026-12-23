/** The logo's shapes (docs/DESIGN.md Logo): a planet lit from one side, in the corner brackets the site puts round
 *  whatever you've picked. One source for the page (src/ui/Mark.tsx) and the icon files (scripts/logo.mjs).
 *  On a 96-unit square. */
const brackets = (inset: number, arm: number) => {
  const a = inset, b = inset + arm, c = 96 - b, d = 96 - a;
  return `M${a} ${b}V${a}H${b}M${c} ${a}H${d}V${b}M${d} ${c}V${d}H${c}M${b} ${d}H${a}V${c}`;
};

/** From about 40 px up, and always on the loading screen. The lit side is a half circle whose other edge is half an ellipse, bulging past the middle:
 *  about two thirds lit. The hairline is the rest of the globe's edge. */
export const FULL = {
  frame: { d: brackets(8, 14), width: 2.2 },
  lit: { d: "M48 21A27 27 0 0 0 48 75A9.72 27 0 0 0 48 21Z", transform: "rotate(28 48 48)" },
  edge: { r: 26.6, width: 0.8 },
};
/** Under that there are too few pixels for the shadow, so the planet is a plain disc. The icon files use it at every size. */
export const SMALL = { frame: { d: brackets(7, 20), width: 8 }, planet: { cx: 48, cy: 48, r: 21 } };
