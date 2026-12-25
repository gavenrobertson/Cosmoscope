// "Watch it cross" (docs/plans/light-delay.md): one pulse of light goes from the selected body to Earth while the
// clock really runs faster, so everything else moves with it and nothing on screen is made up.
import { crossing, sourceOf, speedFor, stream } from "../lib/light";
import type { TargetId } from "../lib/astro";
import { cssMs } from "../lib/duration";
import { motion } from "../scene/motion";
import { glideTo, runClock, stopGlide } from "./glide";
import { LIMIT, displayTime, getState, setLightDelay, setOffset, setState } from "./store";

/** How long "Reached Earth" stays before the clock goes back, in ms. */
const HOLD = 4000;

/** Light times under this many seconds are over before they can be watched (a spacecraft at its flyby of Earth). */
const SHORTEST = 3;

/**
 * The crossing of a pulse leaving at the time on the clock, or null if there's none to watch: it would be too short,
 * or run past the end of a spacecraft's path or the clock's own limit.
 */
export function crossingNow(id: TargetId) {
  const t = displayTime(), c = crossing(id, t);
  if (!c || c.sec < SHORTEST || getState().offsetMs + c.sec * 1000 > LIMIT) return null;
  return stream(id, new Date(t.getTime() + c.sec * 1000)) && c;
}

/** Ends it: the clock glides back to where it was. Does nothing between crossings. */
export function endCrossing() {
  if (!getState().crossing) return;
  glideTo(stopGlide() ?? 0);
}

export function watchCrossing() {
  if (motion.reduced) return;
  // Pressed again mid-crossing, or mid-glide: the clock still goes back to where it was headed first.
  const back = stopGlide() ?? getState().offsetMs, id = getState().selected;
  if (!crossingNow(id)) { if (back !== getState().offsetMs) glideTo(back); return; }
  setLightDelay(true);
  const flight = getState().flight.id;
  setState({ sheet: null, crossing: { id, phase: "framing", left: 0, sec: 0, speed: 1 } });
  const keys = new AbortController();
  // Before the sheet's own Escape (capture), so one press closes an open sheet and the next ends the crossing.
  addEventListener("keydown", (e) => { if (e.key === "Escape" && getState().sheet === null) endCrossing(); }, { capture: true, signal: keys.signal });
  const over = () => { keys.abort(); setState({ crossing: null }); };

  // The camera draws back first, then the light leaves.
  const framing = cssMs("--dur-flight", 2600);
  let t = 0;
  runClock(back, (dt) => {
    const s = getState(), c = s.crossing!;
    // Picking a body flies there, the same one too.
    if (s.flight.id !== flight || !s.layers.lightDelay || s.view !== "sky" || motion.reduced) { endCrossing(); return true; }
    t += dt;
    if (c.phase === "framing" && t >= framing) {
      const left = displayTime(), sec = crossingNow(id)?.sec;
      if (!sec) { endCrossing(); return true; }
      t = 0;
      setState({ crossing: { ...c, phase: "crossing", left: left.getTime(), sec, speed: speedFor(sec) } });
    } else if (c.phase === "crossing") {
      const k = Math.min(1, (t * c.speed) / (c.sec * 1000));
      setOffset(c.left + k * c.sec * 1000 - Date.now());
      if (k === 1) { t = 0; setState({ crossing: { ...c, phase: "arrived" } }); }
    } else if (c.phase === "arrived" && t >= HOLD) endCrossing();
    return true;
  }, over);
}

/** "Mars", "the Sun": where the pulse left from. */
export const sourceName = (id: TargetId) => { const s = sourceOf(id); return s === "Sun" ? "the Sun" : s; };
