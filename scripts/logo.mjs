// Draws the logo options in docs/logo/ from the site's own motif, the graduation tick. Colors are DESIGN.md's tokens.
//   node scripts/logo.mjs
import { writeFileSync } from "node:fs";

const INK = "oklch(93% 0.01 80)", ACCENT = "oklch(80% 0.16 75)";
const n = (v) => +v.toFixed(2);
/** A point on a 96-unit square, `a` degrees clockwise from the top. */
const at = (r, a) => [n(48 + r * Math.sin((a * Math.PI) / 180)), n(48 - r * Math.cos((a * Math.PI) / 180))];
const tick = (r1, r2, a) => `M${at(r1, a)}L${at(r2, a)}`;
const ticks = (list, w, color = INK) => `<path d="${list.join("")}" stroke="${color}" stroke-width="${w}"/>`;
const disc = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const range = (k) => Array.from({ length: k }, (_, i) => i);

/** An arc from `a` to `b` degrees, for the sizes where ticks would run together. */
const arc = (r, a, b, w) => `<path d="M${at(r, a)}A${r} ${r} 0 1 1 ${at(r, b)}" stroke="${INK}" stroke-width="${w}"/>`;

/** A, the dial: a year of ticks with now at the top, and the Sun in the middle. */
function dial(small) {
  // A closed ring: with a gap at the needle it's the power button.
  if (small) return `<circle cx="48" cy="48" r="37" stroke="${INK}" stroke-width="7"/>` + ticks([tick(20, 47, 0)], 11, ACCENT) + disc(48, 48, 10, INK);
  const all = range(72).slice(1);
  return ticks(all.filter((i) => i % 6).map((i) => tick(39, 44, i * 5)), 1.2) + ticks(all.filter((i) => i % 6 === 0).map((i) => tick(34, 44, i * 5)), 1.6)
    + ticks([tick(22, 47, 0)], 2.6, ACCENT) + disc(48, 48, 6, INK);
}

/** B, the C: an orbit of ticks, open at the right like the letter, with the planet in the opening, where it is now. */
function orbitC(small) {
  const [x, y] = at(38, 90);
  if (small) return arc(36, 134, 46, 11) + disc(x - 1, y, 11, ACCENT);
  const N = 54, from = 128, step = (360 - 76) / N; // the letter's opening: 76 degrees, even about the planet
  const all = range(N + 1);
  return ticks(all.filter((i) => i % 6).map((i) => tick(34, 44, from + i * step)), 1.4) + ticks(all.filter((i) => i % 6 === 0).map((i) => tick(29, 44, from + i * step)), 2)
    + disc(x, y, 8, ACCENT);
}

/** C, the sighted planet: a globe lit from one side, in the brackets the site puts round whatever you've picked. */
function sighted(small) {
  const e = small ? 7 : 8, l = small ? 20 : 14, w = small ? 8 : 2.2, r = small ? 21 : 27, f = 96 - e;
  const b = [`M${e} ${e + l}V${e}H${e + l}`, `M${f - l} ${e}H${f}V${e + l}`, `M${f} ${f - l}V${f}H${f - l}`, `M${e + l} ${f}H${e}V${f - l}`].join("");
  // Too few pixels for a shadow when small, so a plain disc. The lit side is a half circle; its edge is half an ellipse, bulging past the middle: about two thirds lit.
  const lit = small ? disc(48, 48, r, INK) : `<path transform="rotate(28 48 48)" d="M48 ${48 - r}A${r} ${r} 0 0 0 48 ${48 + r}A${n(r * 0.36)} ${r} 0 0 0 48 ${48 - r}Z" fill="${INK}"/>`;
  const limb = small ? "" : `<circle cx="48" cy="48" r="${r - 0.4}" stroke="${INK}" stroke-width=".8"/>`;
  return `<path d="${b}" stroke="${INK}" stroke-width="${w}"/>` + limb + lit;
}

for (const [name, draw] of Object.entries({ "a-dial": dial, "b-orbit-c": orbitC, "c-sighted": sighted }))
  for (const small of [false, true])
    writeFileSync(new URL(`../docs/logo/${name}${small ? "-small" : ""}.svg`, import.meta.url),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none">${draw(small)}</svg>\n`);
