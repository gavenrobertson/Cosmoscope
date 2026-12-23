// Draws the icon files in public/ from the logo's shapes (src/lib/mark.ts) and DESIGN.md's colors.
// Needs Node 22.18 or later (it imports TypeScript) and Playwright, as scripts/screenshot.mjs does.
//   node scripts/logo.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { SMALL } from "../src/lib/mark.ts";

const out = (name) => new URL(`../public/${name}`, import.meta.url);
const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const token = (name) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))[1];
const { orbit, planet } = SMALL;
const shapes = (ink) => `<path ${ink} d="${orbit.d}" fill="none" stroke-width="${orbit.width}"/><circle cx="${planet.cx}" cy="${planet.cy}" r="${planet.r}" fill="${token("accent")}"/>`;

// The browser tab: no ground of its own, so the orbit goes dark on a light tab.
writeFileSync(out("favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><style>path{stroke:${token("ink")}}@media(prefers-color-scheme:light){path{stroke:${token("bg")}}}</style>${shapes("")}</svg>\n`);

// Everywhere else it sits on the page's raised ground. `fill` is the mark's share of the tile; the planet
// reaches past the orbit, so the mark moves left by half that to sit centred.
const tile = (fill) => {
  const s = fill, left = 6.5, right = 96;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${token("bg-raised")}"/><g transform="translate(${48 - (s * (left + right)) / 2} ${48 - s * 48}) scale(${s})">${shapes(`stroke="${token("ink")}"`)}</g></svg>`;
};
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const [name, size, fill] of [["favicon-32.png", 32, 0.86], ["apple-touch-icon.png", 180, 0.66], ["icon-192.png", 192, 0.6], ["icon-512.png", 512, 0.6]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${tile(fill)}`);
  await page.screenshot({ path: out(name).pathname });
  await page.close();
}
await browser.close();
