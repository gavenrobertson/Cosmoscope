// Time travels instead of jumping: NOW and a tap on the ruler ease the clock there, and the planets sweep
// along their orbits with it. Dragging and keys still set the time directly.
import { easeInOut } from "../scene/flight";
import { motion } from "../scene/motion";
import { cssMs } from "../lib/duration";
import { getState, setOffset } from "./store";

let frame = 0, goal: number | null = null, cut: (() => void) | null = null;
/** Stops whatever is moving the clock, where it is. Gives where it was going, or null if nothing was. */
export function stopGlide() {
  cancelAnimationFrame(frame);
  const to = goal, end = cut;
  goal = cut = null;
  end?.();
  return to;
}
/**
 * Runs the clock: step is called once a frame with the milliseconds since the last (a tenth of a second at most,
 * so a stall never skips ahead) until it returns false. to is where the clock ends up, stopped is called if
 * something else takes it over first.
 */
export function runClock(to: number, step: (dt: number) => boolean, stopped: (() => void) | null = null) {
  stopGlide();
  goal = to;
  cut = stopped;
  let last = performance.now();
  const next = (now: number) => {
    const dt = Math.min(Math.max(now - last, 0), 100);
    last = now;
    frame = requestAnimationFrame(next); // first, so a step that hands the clock on cancels it
    if (!step(dt)) { cancelAnimationFrame(frame); goal = cut = null; }
  };
  frame = requestAnimationFrame(next);
}
export function glideTo(ms: number) {
  stopGlide();
  const from = getState().offsetMs;
  if (motion.reduced || from === ms) { setOffset(ms); return; }
  const dur = cssMs("--dur-glide", 1600);
  let k = 0;
  runClock(ms, (dt) => {
    k = motion.reduced ? 1 : Math.min(1, k + dt / dur);
    setOffset(k < 1 ? from + (ms - from) * easeInOut(k) : ms);
    return k < 1;
  });
}
