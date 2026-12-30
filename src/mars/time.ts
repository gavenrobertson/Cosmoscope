// The Mars view's clock (docs/plans/mars-surface.md): the sky's own offset from now, kept between the landing and now,
// and moved a whole sol at a time. A sol is a few pixels on the ruler: moving through the time of day as well would
// flash the whole ground from day to night many times a second.
import { DAY } from "../lib/day";
import { cssMs } from "../lib/duration";
import { SOL_DAYS, solAt } from "../lib/mars";
import { easeInOut } from "../scene/flight";
import { motion } from "../scene/motion";
import { runClock, stopGlide } from "../state/glide";
import { displayTime, getState, setOffset } from "../state/store";
import { theRover } from "./rovers";

export const SOL_MS = SOL_DAYS * DAY;
/** How far back the clock goes: to the landing. */
const first = () => theRover().landed - Date.now();

/** The rover's sol at a time, with the time of day as its fraction. */
export const solOf = (t: Date) => solAt(t, theRover().clock);

/** The sol on the clock, with the time of day as its fraction. */
export const solShown = () => solOf(displayTime());
/** Whole sols on (or back) from an offset. Within half a sol of now, it's now; none leaves it where it is. */
export function solsOn(ms: number, sols: number) {
  if (!Math.round(sols)) return ms;
  const to = ms + Math.round(sols) * SOL_MS;
  return to > -SOL_MS / 2 ? 0 : Math.max(to, first());
}

// While the ruler moves, its ticks go smoothly under the finger and the clock follows sol by sol.
let loose: number | null = null;
/** Whether the ruler is under a finger or on its way somewhere. */
export const isMoving = () => loose !== null;
/** The offset the ruler is drawn at. */
export const rulerMs = () => loose ?? getState().offsetMs;
/** Moves the ruler to an offset, and the clock to the nearest whole sol from where it started. */
export function slide(from: number, ms: number) {
  loose = Math.min(0, Math.max(first(), ms));
  setOffset(solsOn(from, (loose - from) / SOL_MS));
}
/** The ruler settles where the clock is. */
export function settle() {
  loose = null;
  setOffset(getState().offsetMs);
}
/** NOW, a tap on the ruler or on the route: the clock runs there sol by sol, and the rover along its route with it. */
export function goToOffset(ms: number) {
  stopGlide();
  const from = getState().offsetMs, dur = cssMs("--dur-glide", 1600);
  if (motion.reduced || from === ms) { loose = null; setOffset(ms); return; }
  let k = 0;
  runClock(ms, (dt) => {
    k = motion.reduced ? 1 : Math.min(1, k + dt / dur);
    if (k < 1) slide(from, from + (ms - from) * easeInOut(k));
    else { loose = null; setOffset(ms); }
    return k < 1;
  }, () => { loose = null; });
}
/** To a sol, at the same time of day. */
export const goToSol = (sol: number) => { const o = stopGlide() ?? getState().offsetMs; goToOffset(solsOn(o, sol - Math.floor(solOf(new Date(Date.now() + o))))); };

/** Back to the sky: whatever was moving the clock stops where it was going. */
export function leaveMars() {
  const to = stopGlide();
  loose = null;
  if (to !== null) setOffset(to);
}
/** Coming from the sky, or from the other rover: the time carries over, but there's no rover before the landing, and nobody knows where it will be. */
export function enterMars() {
  const o = stopGlide() ?? getState().offsetMs;
  loose = null;
  setOffset(Math.min(0, Math.max(first(), o)));
}
