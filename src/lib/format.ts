import { DAY } from "./astro";

const pad = (n: number) => String(n).padStart(2, "0");
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const hms = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
export const dateLine = (d: Date) => `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} · UTC`;
export const kmShort = (km: number) => (km >= 1e9 ? `${(km / 1e9).toFixed(2)} B km` : `${(km / 1e6).toFixed(1)} M km`);

/** "Now", or "+12 d 04 h" / "−3 d 00 h" from now. */
export function offsetText(ms: number): string {
  if (Math.abs(ms) < 1000) return "Now";
  const sign = ms > 0 ? "+" : "−";
  const a = Math.abs(ms), d = Math.floor(a / DAY), h = Math.floor((a % DAY) / 3600000);
  return `${sign}${d} d ${pad(h)} h`;
}
