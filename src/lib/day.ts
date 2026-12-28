/** A day in milliseconds. On its own, so the loading screen's script doesn't bring the astronomy with it (astro.ts). */
export const DAY = 86400000;

// Days as the visitor's calendar has them (docs/plans/local-time.md). Most are 24 hours; the two a year when the
// clocks change aren't, so days are counted on the wall clock: its reading, as if it were a UTC time in ms.
/** What a clock on the visitor's wall reads at a moment. */
export function wall(t: Date | number) {
  const d = new Date(t);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
}
/** The number of the visitor's day a moment falls on: one more each midnight there. */
export const dayNumber = (t: Date | number) => Math.floor(wall(t) / DAY);
/** The same time of day, days later (or earlier). */
export function addDays(t: Date | number, days: number) {
  const d = new Date(t);
  d.setDate(d.getDate() + days);
  return d;
}
