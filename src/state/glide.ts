// Time travels instead of jumping: NOW and a tap on the ruler ease the clock there, and the planets sweep
// along their orbits with it. Dragging and keys still set the time directly.
import { easeInOut } from "../scene/flight";
import { motion } from "../scene/motion";
import { cssMs } from "../lib/duration";
import { getState, setOffset } from "./store";

let frame = 0, goal: number | null = null;
/** Stops a glide where it is. Gives where it was going, or null if there was none. */
export function stopGlide() {
  cancelAnimationFrame(frame);
  const to = goal;
  goal = null;
  return to;
}
export function glideTo(ms: number) {
  stopGlide();
  const from = getState().offsetMs;
  if (motion.reduced || from === ms) { setOffset(ms); return; }
  goal = ms;
  const dur = cssMs("--dur-glide", 1600);
  let k = 0, last = performance.now();
  const step = (now: number) => {
    k = motion.reduced ? 1 : Math.min(1, k + Math.min(now - last, 100) / dur);
    last = now;
    setOffset(k < 1 ? from + (ms - from) * easeInOut(k) : ms);
    if (k < 1) frame = requestAnimationFrame(step);
    else goal = null;
  };
  frame = requestAnimationFrame(step);
}
