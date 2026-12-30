import { DAY } from "./day";

export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const pad = (n: number) => String(n).padStart(2, "0");
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** A time in UTC: "15:15:10". */
export const hms = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;

// The clock's own time and dates are the visitor's (docs/plans/local-time.md): their time zone, and 12 or 24 hours
// as their browser is set.
const TWELVE = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 ?? false;
/** A time of day as it is, with no time zone: on Mars (src/lib/mars.ts). */
export type Hms = [h: number, m: number, s: number];
/** The clock's pieces: ["9", "15", "10", "AM"], or ["21", "15", "10", ""]. */
export function timeParts(d: Date | Hms): [string, string, string, string] {
  const [h, m, s] = d instanceof Date ? [d.getHours(), d.getMinutes(), d.getSeconds()] : d;
  return [TWELVE ? String(h % 12 || 12) : pad(h), pad(m), pad(s), TWELVE ? (h < 12 ? "AM" : "PM") : ""];
}
/** "9:15:10 AM" or "21:15:10"; without the seconds, "9:15 AM" or "21:15". */
export function timeText(d: Date | Hms, seconds = true) {
  const [h, m, s, half] = timeParts(d);
  return `${h}:${m}${seconds ? `:${s}` : ""}${half && `\u00a0${half}`}`;
}
/** The visitor's time zone at that moment: "CST", or "GMT+5:30" where English has no short name for it. */
const zone = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" });
export const zoneName = (d: Date) => zone.formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "";
export const weekday = (d: Date) => WEEKDAYS[d.getDay()];
/** "Tue 22 Dec", where the year is said once elsewhere. */
export const dayShort = (d: Date) => `${weekday(d)} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
/** "5 Sep 1977", in UTC: launches and the like, which are the same day for everyone. */
export const dayPlain = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const dayLine = (d: Date) => `${dayShort(d)} ${d.getFullYear()}`;

export type Units = "imperial" | "metric";
const KM_PER_MI = 1.609344; // exact, by definition
const UNIT = { imperial: { d: "mi", word: "miles" }, metric: { d: "km", word: "kilometres" } } as const;

/**
 * Distance as a value, its short unit and the unit in words, from kilometres:
 * ["157.1", "M km", "million kilometres"] or ["97.6", "M mi", "million miles"].
 * One decimal under a billion, two from a billion up; or `fine`, three, enough to change from one day to the next.
 */
export function distParts(km: number, units: Units, fine = false): [string, string, string] {
  const v = units === "imperial" ? km / KM_PER_MI : km;
  const u = UNIT[units];
  // Rounded before the unit is chosen, so 999.97 million reads 1.00 billion, never 1000.0 million.
  const m = (v / 1e6).toFixed(1);
  return Number(m) < 1000 ? [m, `M ${u.d}`, `million ${u.word}`] : [(v / 1e9).toFixed(fine ? 3 : 2), `B ${u.d}`, `billion ${u.word}`];
}
/** Every mile or kilometre, where it's known (Readout.exact): ["87,512,345", "mi", "miles"]. */
export function distFull(km: number, units: Units): [string, string, string] {
  const u = UNIT[units];
  return [Math.round(units === "imperial" ? km / KM_PER_MI : km).toLocaleString("en-US"), u.d, u.word];
}
/** The rounded figure on one line, for the scene labels: "157.1 M km". */
export const distShort = (km: number, units: Units, fine = false) => { const [v, u] = distParts(km, units, fine); return `${v} ${u}`; };

/**
 * Light time as value/unit pairs, rounded down like elapsed time: 8 min 44 s under an hour,
 * 1 h 15 min from an hour up. "min", not "m", so it never reads as the "M" (million) in "M km".
 */
export function lightTimeParts(sec: number): [string, string][] {
  const s = Math.floor(sec);
  if (s < 3600) return [[String(Math.floor(s / 60)), "min"], [pad(s % 60), "s"]];
  return [[String(Math.floor(s / 3600)), "h"], [pad(Math.floor((s % 3600) / 60)), "min"]];
}

/** Light time in words, rounded down like the readout: "8 minutes", "1 hour 16 minutes". */
export function lightTimeWords(sec: number): string {
  const m = Math.floor(sec / 60), h = Math.floor(m / 60);
  // No-break spaces, so a number never ends a line without its unit.
  return [h && count(h, "hour"), m % 60 && count(m % 60, "minute")].filter(Boolean).map((t) => String(t).replace(" ", "\u00a0")).join(" ") || "less than a minute";
}

/** Light time in words to the second under an hour: "8 minutes 2 seconds", "24 hours 3 minutes". */
export function lightTimeFull(sec: number): string {
  const s = Math.floor(sec);
  if (s >= 3600) return lightTimeWords(sec);
  return [s >= 60 && count(Math.floor(s / 60), "minute"), s % 60 && count(s % 60, "second")].filter(Boolean).join(" ") || "less than a second";
}

/**
 * Range rate in mi/s or km/s: two decimals under 1, one from there up, chosen after rounding so
 * the digit count doesn't jump at 1. Closing or receding from the sign; a rate that rounds to
 * zero (Earth at perihelion and aphelion) has no direction, so it reads "Steady".
 */
export function rateParts(kms: number, units: Units): { word: "Closing" | "Receding" | "Steady"; value: string; unit: string; unitWords: string } {
  const a = Math.abs(units === "imperial" ? kms / KM_PER_MI : kms);
  const value = a < 0.995 ? a.toFixed(2) : a.toFixed(1);
  const word = Number(value) === 0 ? "Steady" : kms < 0 ? "Closing" : "Receding";
  const u = UNIT[units];
  return { word, value, unit: `${u.d}/s`, unitWords: `${u.word} per second` };
}

/** "+12 d 04 h" / "−3 d 00 h" from now. */
export function offsetText(ms: number): string {
  const sign = ms > 0 ? "+" : "−";
  const a = Math.abs(ms), d = Math.floor(a / DAY), h = Math.floor((a % DAY) / 3600000);
  return `${sign}${d} d ${pad(h)} h`;
}

/**
 * The offset in words, for screen readers: "now", "12 days 4 hours ahead", "1 day ago",
 * "less than an hour ahead". With the shown time it ends with that day: ", Fri 1 Jan 2027".
 */
export function offsetWords(ms: number, shown?: Date): string {
  if (Math.abs(ms) < 1000) return "now";
  const a = Math.abs(ms), d = Math.floor(a / DAY), h = Math.floor((a % DAY) / 3600000);
  const span = d === 0 && h === 0 ? "less than an hour" : [d && count(d, "day"), h && count(h, "hour")].filter(Boolean).join(" ");
  return `${span} ${ms > 0 ? "ahead" : "ago"}${shown ? `, ${dayLine(shown)}` : ""}`;
}
