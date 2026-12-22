// The way in (docs/plans/arrival-and-life.md, step 3): the loading screen, then the flight in from deep
// space, then the UI. No imports on purpose: the loading screen shows before the app's own code has arrived.
import { useSyncExternalStore } from "react";

/** idle: nothing to load yet (the Mars view). loading: maps on their way. arriving: the flight in. settled: done.
 *  failed: the app's code didn't arrive. */
export type Phase = "idle" | "loading" | "failed" | "arriving" | "settled";

/** What the first view waits for: the app's code, nine body maps, Earth's lights and clouds, Saturn's rings, the stars. */
const FILES = 14;
/** The dial takes this long to draw itself, so a first arrival doesn't cut it short on a fast connection. */
const DIAL_MS = 1800;
/** A slow connection waits this long at most; then the UI comes in and the scene follows when it can. */
const CAP_MS = 12000;
const SEEN = "cosmoscope.arrived";

/** left: the visitor went to another view, so the loading screen is gone at once, wherever it had got to. */
let state = { phase: "idle" as Phase, progress: 0, left: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<typeof state>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const arrival = () => state;
export const useArrival = () => useSyncExternalStore(subscribe, arrival);

/** The flight in, 0 to 1 in time: CameraRig writes it; the planets and orbits draw themselves in along it. */
export const inbound = { k: 1 };

/** Held on the root for the CSS (base.css, scene.css): "loading" holds every reveal, "arriving" only the UI's. */
const stage = (v: "loading" | "arriving" | "ready") => { document.documentElement.dataset.scene = v; };

let started = 0, wait = 0, leaving = 0;
const files = new Set<string>();
/** A file the first view waits for is in, or has failed (its stand-in is). */
export function fileIn(name: string) {
  files.add(name);
  if (state.phase === "loading") set({ progress: Math.min(1, files.size / FILES) });
}

export function beginLoading() {
  if (state.phase !== "idle") return;
  started = performance.now();
  set({ phase: "loading", progress: Math.min(1, files.size / FILES) });
}

/** The app's code didn't arrive (offline, or a newer version replaced it): the loading screen says so. */
export const failLoading = () => set({ phase: "failed" });

/** The scene has mounted: hold the reveals until sceneIn, or until the wait is up. */
export function holdScene() {
  clearTimeout(leaving);
  beginLoading();
  stage("loading");
  const cap = window.setTimeout(() => { if (document.documentElement.dataset.scene === "loading") settle(); }, CAP_MS);
  return () => {
    clearTimeout(cap);
    clearTimeout(wait);
    delete document.documentElement.dataset.scene;
    // Really gone, not StrictMode's rehearsal, which mounts it again at once.
    leaving = window.setTimeout(() => {
      if (state.phase === "failed") return; // the scene fell over: its message stays
      inbound.k = 1;
      set(state.phase === "loading" ? { phase: "idle" } : { phase: "settled", left: true });
    });
  };
}

/**
 * Everything is in and drawn once. The first time in a session, and only if `fly` (motion on, no body asked
 * for by link), the camera flies in; otherwise the scene and the UI come straight in.
 */
export function sceneIn(fly: boolean) {
  if (state.phase !== "loading") { settle(); return; }
  let first = false;
  try { first = !sessionStorage.getItem(SEEN); } catch { /* storage blocked: no flight, rather than one every time */ }
  if (!fly || !first) { settle(); return; }
  clearTimeout(wait);
  wait = window.setTimeout(() => {
    if (state.phase !== "loading") return;
    try { sessionStorage.setItem(SEEN, "1"); } catch { /* as above */ }
    inbound.k = 0;
    stage("arriving");
    set({ phase: "arriving" });
  }, Math.max(0, DIAL_MS - (performance.now() - started)));
}

/** The UI comes in: the flight is nearly there, there is none, or the wait was long enough. */
export function settle() {
  stage("ready");
  if (state.phase !== "settled") set({ phase: "settled", progress: 1 });
}
