// Draws the icon files in public/ from the logo's shapes (src/lib/mark.ts) and DESIGN.md's colors.
// Needs Node 22.18 or later (it imports TypeScript) and Playwright, as scripts/screenshot.mjs does.
//   node scripts/logo.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { SMALL } from "../src/lib/mark.ts";

const out = (name) => new URL(`../public/${name}`, import.meta.url);
const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const token = (name) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))[1];
const { frame, planet } = SMALL;
const shapes = (ink) => `<g stroke="${ink}" fill="${ink}"><path d="${frame.d}" fill="none" stroke-width="${frame.width}"/><circle cx="${planet.cx}" cy="${planet.cy}" r="${planet.r}" stroke="none"/></g>`;

// The browser tab: no ground of its own, so the mark goes dark on a light tab.
writeFileSync(out("favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><style>svg{color:${token("ink")}}@media(prefers-color-scheme:light){svg{color:${token("bg")}}}</style>${shapes("currentColor")}</svg>\n`);

// Everywhere else it sits on the page's raised ground. `fill` is the mark's share of the tile.
const tile = (fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${token("bg-raised")}"/><g transform="translate(${48 - fill * 48} ${48 - fill * 48}) scale(${fill})">${shapes(token("ink"))}</g></svg>`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const [name, size, fill] of [["favicon-32.png", 32, 0.875], ["apple-touch-icon.png", 180, 0.62], ["icon-192.png", 192, 0.55], ["icon-512.png", 512, 0.55]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${tile(fill)}`);
  await page.screenshot({ path: out(name).pathname });
  await page.close();
}
await browser.close();
