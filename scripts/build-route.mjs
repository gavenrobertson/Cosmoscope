// Saves Perseverance's route to public/mars/route.json, for when NASA or the Worker is down: before each publish.
// The same code answers /api/mars/route (worker/route.ts).
//   npm run route
import { readFileSync, writeFileSync } from "node:fs";
import { MAP, route } from "../worker/route.ts";

const dir = new URL("../public/mars/", import.meta.url), ground = JSON.parse(readFileSync(new URL("ground.json", dir)));
for (const k of ["east", "north", "radius", "cols", "rows"]) if (MAP[k] !== ground[k]) throw new Error(`worker/route.ts has another ${k} than ground.json`);
const r = await route(async (url) => {
  const a = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!a.ok) throw new Error(`${url}: ${a.status}`);
  return a;
}, new Date());
const text = JSON.stringify(r), last = r.stops.at(-1);
writeFileSync(new URL("route.json", dir), text);
console.log(`${r.stops.length} stops to sol ${last[0]}, ${(last[6] / 1609.344).toFixed(2)} miles, ${r.line.reduce((n, p) => n + p.sol.length, 0)} points in ${r.line.length} pieces, ${(text.length / 1000).toFixed(0)} KB`);
