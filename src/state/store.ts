// App state shared by the DOM UI and the 3D scene. The scene reads it every frame
// with getState() (no React re-render); the UI subscribes with useStore().
import { useSyncExternalStore } from "react";
import type { BodyId } from "../lib/astro";
import { DAY } from "../lib/astro";

export type View = "sky" | "mars";
export type Sheet = null | "about" | "details" | "layers";

export interface State {
  view: View;
  selected: BodyId;
  /** Bumped when the camera should travel to the selected body. */
  flight: { id: number; instant: boolean };
  offsetMs: number;
  sheet: Sheet;
  layers: { spacecraft: boolean; lightDelay: boolean };
  /** Sound on (src/audio/engine.ts). Remembered between visits; off until the visitor turns it on. */
  sound: boolean;
}

let state: State = {
  view: "sky",
  selected: "Mars",
  flight: { id: 0, instant: false },
  offsetMs: 0,
  sheet: null,
  layers: { spacecraft: false, lightDelay: false },
  sound: (() => { try { return localStorage.getItem("cosmoscope.sound") === "on"; } catch { return false; } })(),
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
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state));
}

/** The time everything on screen is computed for. */
export const displayTime = () => new Date(Date.now() + state.offsetMs);

const LIMIT = 36500 * DAY;
export function setOffset(ms: number) {
  const clamped = Math.max(-LIMIT, Math.min(LIMIT, ms));
  setState({ offsetMs: Math.abs(clamped) < 1000 ? 0 : clamped });
}

export function selectBody(id: BodyId, travel = true, instant = false) {
  setState({ selected: id, flight: travel ? { id: state.flight.id + 1, instant } : state.flight });
}
