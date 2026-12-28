// How far the app's own distances are off JPL Horizons' (scripts/build-distances.mjs), so the full distance can be
// shown to the mile (docs/plans/live-distance.md). Only for the dates and bodies in the file.
import data from "../data/distances.json";
import { fetched } from "./spacecraft";

const table: Partial<Record<string, { hours: number; km: number[] }>> = data.off;
const START = Date.parse(data.start);

/** The curve through evenly spaced values, at x (0 is the first): a cubic through the nearest four. Null past either end. */
export function between(v: number[], x: number): number | null {
  const i = Math.floor(x), s = x - i;
  if (i < 1 || i + 2 >= v.length) return null;
  const [a, b, c, d] = [v[i - 1], v[i], v[i + 1], v[i + 2]];
  return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)));
}

/** Kilometres to take off the app's figure, or null where Horizons' isn't stored. */
export function correctionKm(id: string, date: Date, craft: boolean): number | null {
  const t = table[id];
  // A spacecraft's is for one set of paths: a page that has fetched newer ones rounds instead.
  if (!t || (craft && fetched?.toISOString().slice(0, 10) !== data.paths)) return null;
  return between(t.km, (date.getTime() - START) / (t.hours * 3600000));
}
