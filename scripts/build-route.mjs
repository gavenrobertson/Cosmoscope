// Saves both rovers' routes to public/mars, for when NASA or the Worker is down: before each publish.
// The same code answers /api/mars/route and /api/mars/curiosity/route (worker/route.ts).
//   npm run route
import { readFileSync, writeFileSync } from "node:fs";
import { route, SITES } from "../worker/route.ts";

const get = async (url) => {
  const a = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!a.ok) throw new Error(`${url}: ${a.status}`);
  return a;
};
await Promise.all(Object.entries(SITES).map(async ([name, site]) => {
  const dir = new URL(`../public/mars/${site.files}/`, import.meta.url), ground = JSON.parse(readFileSync(new URL("ground.json", dir)));
  for (const k of ["east", "north", "radius", "cols", "rows"]) if (Math.abs(site[k] - ground[k]) > 0.001) throw new Error(`worker/route.ts has another ${k} for ${name} than ground.json`);
  const r = await route(get, new Date(), site), text = JSON.stringify(r), last = r.stops.at(-1);
  writeFileSync(new URL("route.json", dir), text);
  console.log(`${name}: ${r.stops.length} stops to sol ${last[0]}, ${(last[6] / 1609.344).toFixed(2)} miles, ${r.line.reduce((n, p) => n + p.sol.length, 0)} points in ${r.line.length} pieces, ${(text.length / 1000).toFixed(0)} KB`);
}));
