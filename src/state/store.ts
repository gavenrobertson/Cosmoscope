// App state shared by the DOM UI and the 3D scene. The scene reads it every frame
// with getState() (no React re-render); the UI subscribes with useStore().
import { useSyncExternalStore } from "react";
import { isCraft, type TargetId } from "../lib/astro";
import { DAY, addDays, wall } from "../lib/day";
import type { Units } from "../lib/format";
import { loadPaths } from "../lib/spacecraft";

export type View = "sky" | "mars";
export type RoverId = "perseverance" | "curiosity";
export type Sheet = null | "about" | "details" | "layers";

/**
 * One pulse of light on its way to Earth (src/state/crossing.ts). framing: the camera draws back. crossing: it left at
 * `left` (the clock's time, in ms) and takes `sec`, with the clock running `speed` times faster. arrived: it's there.
 */
export interface Crossing { id: TargetId; phase: "framing" | "crossing" | "arrived"; left: number; sec: number; speed: number }

export interface State {
  view: View;
  /** Whose surface the Mars view shows (src/mars/rovers.ts). */
  rover: RoverId;
  selected: TargetId;
  /** Bumped when the camera should travel: to the selected body, or back to the whole system (home). */
  flight: { id: number; instant: boolean; home: boolean };
  offsetMs: number;
  sheet: Sheet;
  /** The photo the Details sheet opens at, from the rail's thumbnails; null opens it at the top. */
  photo: number | null;
  /** The Layers sheet's switches. Both are remembered, and off until the visitor turns them on (docs/plans/spacecraft-layer.md, light-delay.md). */
  layers: { spacecraft: boolean; lightDelay: boolean };
  crossing: Crossing | null;
  /** The spacecraft's paths: fetched the first time the layer is on. */
  crafts: "idle" | "loading" | "ready" | "failed";
  /** Sound on (src/audio/engine.ts). Remembered between visits; off until the visitor turns it on. */
  sound: boolean;
  /** Distance units, imperial unless the visitor picked metric (docs/plans/units.md). Remembered. */
  units: Units;
  /** The visitor stopped the scene's own motion from the Layers sheet (docs/plans/scene-controls.md). Remembered. */
  motionOff: boolean;
}

// Read once, before the first render, and put on the root, so a remembered "off" never shows the
// page-load reveal (base.css, scene.css). The system setting is src/scene/motion.ts's to follow.
const motionOff = (() => { try { return localStorage.getItem("cosmoscope.motion") === "off"; } catch { return false; } })();
if (motionOff && typeof document !== "undefined") document.documentElement.dataset.motion = "off";

function isOn(key: string) { try { return localStorage.getItem(key) === "on"; } catch { return false; } }
let state: State = {
  view: "sky",
  rover: "perseverance",
  selected: "Mars",
  flight: { id: 0, instant: false, home: true },
  offsetMs: 0,
  sheet: null,
  photo: null,
  layers: { spacecraft: isOn("cosmoscope.spacecraft"), lightDelay: isOn("cosmoscope.light") },
  crossing: null,
  crafts: "idle",
  sound: isOn("cosmoscope.sound"),
  units: (() => { try { return localStorage.getItem("cosmoscope.units") === "metric" ? "metric" : "imperial"; } catch { return "imperial"; } })(),
  motionOff,
};
const listeners = new Set<() => void>();

export const getState = () => state;
export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
export function setUnits(units: Units) {
  try { localStorage.setItem("cosmoscope.units", units); } catch { /* private mode: this visit only */ }
  setState({ units });
}
/**
 * The Motion switch. data-motion stays on the root from the first choice on ("on" or "off"), so turning
 * motion back on doesn't play the page-load reveal a second time.
 */
export function setMotionOff(off: boolean) {
  try {
    if (off) localStorage.setItem("cosmoscope.motion", "off");
    else localStorage.removeItem("cosmoscope.motion");
  } catch { /* private mode: this visit only */ }
  document.documentElement.dataset.motion = off ? "off" : "on";
  setState({ motionOff: off });
}
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state));
}

/** The time everything on screen is computed for. */
export const displayTime = () => new Date(Date.now() + state.offsetMs);

/** How far the clock is from now, as clocks and calendars count it: a day on is 1 d 00 h, even when the clocks change between. */
export const wallOffset = () => { const now = Date.now(); return wall(now + state.offsetMs) - wall(now); };
/** The offset that shows the same time of day, days on from what another offset shows. */
export const offsetPlusDays = (ms: number, days: number) => { const now = Date.now(); return addDays(now + ms, days).getTime() - now; };

/** As far as the clock goes, either way: 100 years. */
export const LIMIT = 36500 * DAY;
export function setOffset(ms: number) {
  const clamped = Math.max(-LIMIT, Math.min(LIMIT, ms));
  setState({ offsetMs: Math.abs(clamped) < 1000 ? 0 : clamped });
}

/** Fetches the spacecraft's paths, once; after a failure, again. */
export function loadCrafts() {
  if (state.crafts === "loading" || state.crafts === "ready") return;
  setState({ crafts: "loading" });
  loadPaths().then(() => setState({ crafts: "ready" }), (e) => {
    console.warn("The spacecraft paths didn't load", e);
    setState({ crafts: "failed" });
  });
}
/** The Spacecraft switch. Off, a followed spacecraft is gone from the scene, so the view goes back to the overview. */
export function setSpacecraft(on: boolean) {
  try { localStorage.setItem("cosmoscope.spacecraft", on ? "on" : "off"); } catch { /* private mode: this visit only */ }
  setState({ layers: { ...state.layers, spacecraft: on } });
  if (on) loadCrafts();
  else if (isCraft(state.selected)) goHome("Sun");
}
/** The Light delay switch. */
export function setLightDelay(on: boolean) {
  try { localStorage.setItem("cosmoscope.light", on ? "on" : "off"); } catch { /* private mode: this visit only */ }
  setState({ layers: { ...state.layers, lightDelay: on } });
}

export function selectBody(id: TargetId, travel = true, instant = false) {
  // A link to a spacecraft shows the layer for this visit; only the switch is remembered.
  if (isCraft(id) && !state.layers.spacecraft) setState({ layers: { ...state.layers, spacecraft: true } });
  if (isCraft(id)) loadCrafts();
  setState({ selected: id, flight: travel ? { id: state.flight.id + 1, instant, home: false } : state.flight });
}
/** Back to the whole system; what's selected stays selected, unless it's gone. */
export const goHome = (selected = state.selected) => setState({ selected, flight: { id: state.flight.id + 1, instant: false, home: true } });
