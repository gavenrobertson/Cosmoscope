// Fetches each spacecraft's path from JPL Horizons and writes public/spacecraft/paths.json
// (docs/plans/spacecraft-layer.md). Run it before each publish: a path changes when a craft manoeuvres.
//   npm run spacecraft
// Behind a proxy: NODE_USE_ENV_PROXY=1 npm run spacecraft
//
// Horizons gives a table of positions and speeds. The app draws a cubic curve through a few of them, so this
// keeps only the points it needs for that curve to stay within TOLERANCE_KM of every row in the table. Where
// the table itself is too coarse to tell (a flyby, a launch), it asks again for that stretch in finer steps.
// One request at a time, as JPL asks.
import { mkdir, writeFile } from "node:fs/promises";

const API = "https://ssd.jpl.nasa.gov/api/horizons.api";
const TOLERANCE_KM = 8000; // the app promises 10,000: the rest is for the gaps between rows
const FINEST = 1 / 1440; // a minute, in days
const J2000 = 2451545;
/** Horizons' number for each craft, and the first table's step in days: finer for those that swing past planets or the Sun often. */
const CRAFT = {
  "Voyager 1": [-31, 1],
  "Voyager 2": [-32, 1],
  "New Horizons": [-98, 1],
  "Lucy": [-49, 1 / 4],
  "Parker Solar Probe": [-96, 1 / 12],
  "Psyche": [-255, 1 / 12], // it swings past Mars, 2026-05-15
  "Juice": [-28, 1 / 12],
  "Europa Clipper": [-159, 1 / 12],
};

async function ask(params) {
  const q = new URLSearchParams({ format: "json", OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", CENTER: "'500@10'", VEC_TABLE: "'2'", CSV_FORMAT: "'YES'", REF_PLANE: "'ECLIPTIC'", ...params });
  for (let tries = 0; ; tries++) {
    try {
      const r = await fetch(`${API}?${q}`);
      if (!r.ok) throw new Error(`Horizons answered ${r.status}`);
      const d = await r.json();
      return `${d.result ?? ""}${d.error ?? ""}`;
    } catch (e) {
      if (tries === 3) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * (tries + 1)));
    }
  }
}

/** Rows of [days since J2000 (TDB), x, y, z (km), vx, vy, vz (km/s)], heliocentric, ecliptic of J2000. Dates are in the same days. */
async function table(id, from, to, step) {
  const rows = [], n = Math.max(1, Math.round((to - from) / step)), most = 60000; // Horizons stops at 90,000 lines
  for (let i = 0; i < n; i += most) {
    const m = Math.min(most, n - i), day = (k) => (J2000 + from + ((to - from) * k) / n).toFixed(9);
    const text = await ask({ COMMAND: `'${id}'`, START_TIME: `'JD${day(i)}'`, STOP_TIME: `'JD${day(i + m)}'`, STEP_SIZE: `'${m}'` });
    const body = /\$\$SOE([\s\S]*?)\$\$EOE/.exec(text)?.[1];
    if (!body) throw new Error(`No table for ${id}: ${text.replace(/\s+/g, " ").slice(-300)}`);
    for (const line of body.trim().split("\n")) {
      const c = line.split(","), t = Number(c[0]) - J2000;
      if (!rows.length || t > rows.at(-1)[0]) rows.push([t, ...c.slice(2, 8).map(Number)]);
    }
  }
  return rows;
}

/** The first and last moments Horizons has, from what it says when asked for a day outside them. */
async function coverage(id) {
  const limit = async (day, word) => {
    const m = new RegExp(`${word} A\\.D\\. (\\d+)-([A-Z]+)-(\\d+) (\\d+):(\\d+):([\\d.]+)`).exec(await ask({ COMMAND: `'${id}'`, START_TIME: `'${day}'`, STOP_TIME: `'${day} 12:00'`, STEP_SIZE: "'1 d'" }));
    if (!m) throw new Error(`No limits for ${id}`);
    const month = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ").indexOf(m[2]);
    return Date.UTC(+m[1], month, +m[3], +m[4], +m[5], +m[6]) / 86400000 + 2440587.5 - J2000;
  };
  // A minute inside, clear of the rounding in the message.
  return [(await limit("1950-01-01", "prior to")) + FINEST, (await limit("2199-01-01", "after")) - FINEST];
}

/** The curve between two points, at day t: a cubic through both positions and speeds. The same as src/lib/spacecraft.ts. */
function between(a, b, t) {
  const h = (b[0] - a[0]) * 86400, s = (t - a[0]) / (b[0] - a[0]), s2 = s * s, s3 = s2 * s;
  return [1, 2, 3].map((i) => (2 * s3 - 3 * s2 + 1) * a[i] + (s3 - 2 * s2 + s) * h * a[i + 3] + (3 * s2 - 2 * s3) * b[i] + (s3 - s2) * h * b[i + 3]);
}

/** The rows to keep, as indexes: from each, the longest stride whose curve stays close to every row it skips. */
function thin(rows) {
  const ok = (i, j) => {
    if (j >= rows.length) return false;
    for (let k = i + 1; k < j; k++) {
      const p = between(rows[i], rows[j], rows[k][0]);
      if (Math.hypot(p[0] - rows[k][1], p[1] - rows[k][2], p[2] - rows[k][3]) > TOLERANCE_KM) return false;
    }
    return true;
  };
  const keep = [0];
  while (keep.at(-1) < rows.length - 1) {
    const i = keep.at(-1);
    let lo = 1, hi = 2;
    while (ok(i, i + hi)) { lo = hi; hi *= 2; }
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(i, i + mid)) lo = mid; else hi = mid; }
    keep.push(i + lo);
  }
  return keep;
}

async function path(id, from, to, step) {
  const rows = await table(id, from, to, step), keep = thin(rows), out = [rows[0]];
  for (let k = 1; k < keep.length; k++) {
    // A stride of one or two rows says nothing about the path between them: the whole run of them again, finer.
    if (step > FINEST && keep[k] - keep[k - 1] <= 2) {
      const first = keep[k - 1];
      while (k + 1 < keep.length && keep[k + 1] - keep[k] <= 2) k++;
      const finer = await path(id, rows[first][0], rows[keep[k]][0], Math.max(FINEST, step / 12));
      out.push(...finer.slice(1));
    } else out.push(rows[keep[k]]);
  }
  return out;
}

const out = { source: "JPL Horizons", fetched: new Date().toISOString().slice(0, 10), columns: ["days since J2000 (TDB)", "x", "y", "z (km, heliocentric, ecliptic of J2000)", "vx", "vy", "vz (km/s)"], paths: {} };
const only = process.argv.slice(2);
for (const [name, [id, step]] of Object.entries(CRAFT)) {
  if (only.length && !only.includes(name)) continue;
  const [from, to] = await coverage(id);
  const points = await path(id, from, to, step);
  out.paths[name] = points.map(([t, x, y, z, vx, vy, vz]) => [+t.toFixed(6), Math.round(x), Math.round(y), Math.round(z), +vx.toFixed(6), +vy.toFixed(6), +vz.toFixed(6)]).flat();
  console.log(`${name}: ${points.length} points`);
}
await mkdir("public/spacecraft", { recursive: true });
await writeFile(only.length ? process.env.OUT ?? "/dev/null" : "public/spacecraft/paths.json", JSON.stringify(out) + "\n");
