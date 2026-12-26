/** The logo's shapes (docs/DESIGN.md Logo): a planet in the corner brackets the site puts round
 *  whatever you've picked. One source for the page (src/ui/Mark.tsx) and the icon files (scripts/logo.mjs).
 *  On a 96-unit square. */
const brackets = (inset: number, arm: number) => {
  const a = inset, b = inset + arm, c = 96 - b, d = 96 - a;
  return `M${a} ${b}V${a}H${b}M${c} ${a}H${d}V${b}M${d} ${c}V${d}H${c}M${b} ${d}H${a}V${c}`;
};

export const SMALL = { frame: { d: brackets(7, 20), width: 8 }, planet: { cx: 48, cy: 48, r: 21 } };
