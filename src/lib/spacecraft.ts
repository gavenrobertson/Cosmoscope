// Where the spacecraft are, from the paths scripts/build-spacecraft.mjs fetched from JPL Horizons
// (docs/plans/spacecraft-layer.md). A path is a few points with speeds; a cubic curve through them stays
// within 10,000 km of Horizons.
import * as A from "astronomy-engine";

/** In the order of the Layers sheet's list: farthest first on the day this was built. */
export const CRAFT_IDS = ["Voyager 1", "Voyager 2", "New Horizons", "Lucy", "Parker Solar Probe", "Psyche", "Juice", "Europa Clipper"] as const;
export type CraftId = (typeof CRAFT_IDS)[number];
export const isCraft = (id: string): id is CraftId => (CRAFT_IDS as readonly string[]).includes(id);

/** Numbers per point: days since J2000 (TDB), x, y, z in km (heliocentric, ecliptic of J2000), then km/s. */
const N = 7;
export interface Path { points: number[]; start: Date; end: Date }
export interface File { fetched: string; paths: Record<CraftId, number[]> }

let paths: Partial<Record<CraftId, Path>> = {};
/** The day the paths were fetched from Horizons. */
export let fetched: Date | null = null;

/** Days since J2000 in the paths' own time scale, which runs 69 seconds ahead of UTC today. */
export const craftDay = (date: Date) => A.MakeTime(date).tt;
/** The date of a day in a path: craftDay backwards. */
export const craftDate = (tt: number) => A.AstroTime.FromTerrestrialTime(tt).date;

export async function loadPaths() {
  const r = await fetch("/spacecraft/paths.json");
  if (!r.ok) throw new Error(`Spacecraft paths: ${r.status}`);
  usePaths((await r.json()) as File);
}
export function usePaths(file: File) {
  const next: typeof paths = {};
  for (const id of CRAFT_IDS) {
    const points = file.paths[id];
    next[id] = { points, start: craftDate(points[0]), end: craftDate(points[points.length - N]) };
  }
  paths = next;
  fetched = new Date(file.fetched);
}
export const pathOf = (id: CraftId) => paths[id];

/** Whether the craft has launched by then, and its path still runs. Undefined until the paths are in. */
export function craftState(id: CraftId, date: Date): "before" | "flying" | "after" | undefined {
  const p = paths[id];
  return p && (date < p.start ? "before" : date > p.end ? "after" : "flying");
}

/** Heliocentric position in km (ecliptic of J2000) on a day of the path, or null outside it. Writes into out. */
export function craftKm(id: CraftId, tt: number, out: [number, number, number] = [0, 0, 0]) {
  const p = paths[id]?.points;
  if (!p || tt < p[0] || tt > p[p.length - N]) return null;
  let lo = 0, hi = p.length / N - 1; // the last point at or before tt
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p[mid * N] <= tt) lo = mid; else hi = mid; }
  const a = lo * N, b = a + N, days = p[b] - p[a], h = days * 86400;
  const s = (tt - p[a]) / days, s2 = s * s, s3 = s2 * s;
  const a0 = 2 * s3 - 3 * s2 + 1, a1 = (s3 - 2 * s2 + s) * h, b0 = 3 * s2 - 2 * s3, b1 = (s3 - s2) * h;
  for (let i = 1; i <= 3; i++) out[i - 1] = a0 * p[a + i] + a1 * p[a + i + 3] + b0 * p[b + i] + b1 * p[b + i + 3];
  return out;
}
