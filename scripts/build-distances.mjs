// Fetches each planet's and spacecraft's exact distance from JPL Horizons and writes src/data/distances.json: how far
// the app's own figure is off, every few hours for the next year or so (docs/plans/live-distance.md). The app takes
// that off, so its full distance is right to the last few miles. `npm run spacecraft` runs it, after the paths.
// Behind a proxy: NODE_USE_ENV_PROXY=1.
//
// It asks for a distance every 3 hours, and keeps the fewest that still give all the others within TOLERANCE_KM.
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";

const API = "https://ssd.jpl.nasa.gov/api/horizons.api";
const HOUR = 3600000, ROWS = 8; // rows a day
const PAST = 32, AHEAD = 400; // days either side of today
const TOLERANCE_KM = 2.5;
/** Horizons' number for each. Earth's own distance is the Sun's. */
const NUMBER = {
  "Sun": 10, "Mercury": 199, "Venus": 299, "Mars": 499, "Jupiter": 599, "Saturn": 699, "Uranus": 799, "Neptune": 899,
  "Voyager 1": -31, "Voyager 2": -32, "New Horizons": -98, "Lucy": -49, "Parker Solar Probe": -96, "Psyche": -255, "Juice": -28, "Europa Clipper": -159,
};

// The app's own code, so what's stored is exactly what it needs.
const vite = await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { modelKm } = await vite.ssrLoadModule("/src/lib/astro.ts");
const { between } = await vite.ssrLoadModule("/src/lib/correction.ts");
const { usePaths } = await vite.ssrLoadModule("/src/lib/spacecraft.ts");
const paths = JSON.parse(await readFile("public/spacecraft/paths.json", "utf8"));
usePaths(paths);

const start = Math.floor(Date.now() / (24 * HOUR)) * 24 * HOUR - PAST * 24 * HOUR, count = (PAST + AHEAD) * ROWS + 1;
const jd = (ms) => (ms / 86400000 + 2440587.5).toFixed(6);

/** Kilometres from Earth's centre every 3 hours, light time and all, as the light arriving then shows it. */
async function truth(id) {
  const q = new URLSearchParams({
    format: "json", COMMAND: `'${id}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'OBSERVER'", CENTER: "'500@399'",
    START_TIME: `'JD${jd(start)}'`, STOP_TIME: `'JD${jd(start + ((count - 1) * 24 * HOUR) / ROWS)}'`, STEP_SIZE: `'${count - 1}'`,
    QUANTITIES: "'20'", RANGE_UNITS: "'KM'", CSV_FORMAT: "'YES'", CAL_FORMAT: "'JD'", EXTRA_PREC: "'YES'",
  });
  for (let tries = 0; ; tries++) {
    try {
      const r = await fetch(`${API}?${q}`);
      if (!r.ok) throw new Error(`Horizons answered ${r.status}`);
      const d = await r.json(), body = /\$\$SOE([\s\S]*?)\$\$EOE/.exec(d.result ?? "")?.[1];
      const km = body?.trim().split("\n").map((l) => Number(l.split(",")[3])) ?? [];
      // Never write a file with holes in it: every distance missing from it is rounded on the site.
      if (km.length !== count || !km.every((v) => v > 0)) throw new Error(`No full table for ${id}: ${String(d.result ?? d.error).replace(/\s+/g, " ").slice(-160)}`);
      return km;
    } catch (e) {
      if (tries === 3) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * (tries + 1)));
    }
  }
}

const off = {};
for (const [name, id] of Object.entries(NUMBER)) {
  const km = await truth(id);
  const err = km.map((v, i) => { const m = modelKm(name, new Date(start + (i * 24 * HOUR) / ROWS)); return m === null ? NaN : m - v; });
  let done = false;
  for (const every of [16, 8, 4, 2]) {
    const nodes = err.filter((_, i) => i % every === 0).map(Math.round), hours = (24 / ROWS) * every;
    let worst = 0;
    err.forEach((e, i) => { const c = between(nodes, i / every); if (c !== null) worst = Math.max(worst, Math.abs(c - e)); });
    if (!(worst <= TOLERANCE_KM)) continue;
    off[name] = { hours, km: nodes };
    console.log(`${name}: every ${hours} h, within ${worst.toFixed(1)} km`);
    done = true;
    break;
  }
  if (!done) console.log(`${name}: left out, it changes too fast to store; the app rounds its distance`);
}
await vite.close();
await writeFile("src/data/distances.json", JSON.stringify({ source: "JPL Horizons", fetched: new Date().toISOString().slice(0, 10), paths: paths.fetched, start: new Date(start).toISOString(), off }) + "\n");
