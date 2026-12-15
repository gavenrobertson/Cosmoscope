import { DAY } from "./astro";

const pad = (n: number) => String(n).padStart(2, "0");
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const hms = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
export const dateLine = (d: Date) => `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} · UTC`;
export const kmShort = (km: number) => (km >= 1e9 ? `${(km / 1e9).toFixed(2)} B km` : `${(km / 1e6).toFixed(1)} M km`);

/** Distance as a value and its unit, the same figure as kmShort: ["157.1", "M km"]. */
export const kmParts = (km: number): [string, string] => (km >= 1e9 ? [(km / 1e9).toFixed(2), "B km"] : [(km / 1e6).toFixed(1), "M km"]);

/**
 * Light time as value/unit pairs, rounded down like elapsed time: 8 min 44 s under an hour,
 * 1 h 15 min from an hour up. "min", not "m", so it never reads as the "M" (million) in "M km".
 */
export function lightTimeParts(sec: number): [string, string][] {
  const s = Math.floor(sec);
  if (s < 3600) return [[String(Math.floor(s / 60)), "min"], [pad(s % 60), "s"]];
  return [[String(Math.floor(s / 3600)), "h"], [pad(Math.floor((s % 3600) / 60)), "min"]];
}

/**
 * Range rate in km/s: two decimals under 1 km/s, one from there up, chosen after rounding so
 * the digit count doesn't jump at 1. Closing or receding from the sign; a rate that rounds to
 * zero (Earth at perihelion and aphelion) has no direction, so it's labelled "Range rate".
 */
export function rateParts(kms: number): { word: "Closing" | "Receding" | "Range rate"; value: string } {
  const a = Math.abs(kms);
  const value = a < 0.995 ? a.toFixed(2) : a.toFixed(1);
  const word = Number(value) === 0 ? "Range rate" : kms < 0 ? "Closing" : "Receding";
  return { word, value };
}

/** "Now", or "+12 d 04 h" / "−3 d 00 h" from now. */
export function offsetText(ms: number): string {
  if (Math.abs(ms) < 1000) return "Now";
  const sign = ms > 0 ? "+" : "−";
  const a = Math.abs(ms), d = Math.floor(a / DAY), h = Math.floor((a % DAY) / 3600000);
  return `${sign}${d} d ${pad(h)} h`;
}
