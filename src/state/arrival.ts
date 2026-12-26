// The way in (docs/plans/arrival-and-life.md, step 3): the loading screen, then the flight in from deep
// space, then the UI. No imports on purpose: the loading screen shows before the app's own code has arrived.
import { useSyncExternalStore } from "react";

/** idle: nothing to load yet (the Mars view). loading: maps on their way. arriving: the flight in. settled: done.
 *  failed: the app's code didn't arrive. */
export type Phase = "idle" | "loading" | "failed" | "arriving" | "settled";

/** What the first view waits for, in kilobytes as they're sent: the loading screen's two pictures, the app's code, nine
 *  body maps, Earth's lights and clouds, Saturn's rings, the stars. The server doesn't say how long a file is, so
 *  their sizes are kept here (`ls -l public/textures`; near enough will do: a file counts in full only once it's in). */
const KB: Record<string, number> = {
  "dawn/night": 60, "dawn/day": 130, app: 347,
  "Sun/color": 139, "Mercury/color": 130, "Venus/color": 86, "Earth/color": 87, "Mars/color": 133, "Jupiter/color": 121,
  "Saturn/color": 57, "Uranus/color": 4, "Neptune/color": 32, "Earth/night": 54, "Earth/clouds": 133, "Saturn/ring": 17, "Sky/stars": 322,
};
const ALL_KB = Object.values(KB).reduce((a, b) => a + b);
/** Sunrise takes at least this long to cross, so a first arrival doesn't cut it short on a fast connection. */
const DAWN_MS = 1800;
/** After the last file the light gets this long to finish crossing (loader.css moves it over --dur-reveal). */
const LIGHT_MS = 900;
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

let started = 0, full = 0, wait = 0, leaving = 0;
/** Kilobytes in, per file. */
const files = new Map<string, number>();
const share = () => [...files.values()].reduce((a, b) => a + b, 0) / ALL_KB;
function count(name: string, kb: (size: number) => number) {
  const key = name.replace(/-\d+$/, ""), size = KB[key]; // Earth's color map has the month on its name
  if (size === undefined) return;
  files.set(key, Math.max(files.get(key) ?? 0, kb(size)));
  if (state.phase !== "loading") return;
  // By whole percents: more would only redraw the same number.
  const progress = Math.min(1, share());
  if (progress >= 0.9999) full ||= performance.now();
  if (progress >= 0.9999 || progress - state.progress >= 0.01) set({ progress: progress >= 0.9999 ? 1 : progress });
}
/** A file the first view waits for is in, or has failed (its stand-in is). */
export const fileIn = (name: string) => count(name, (size) => size);
/** Part of one is: `part` of it, 0 to 1, or `bytes` so far. The last twentieth waits until it can be used. */
export const filePart = (name: string, part: number) => count(name, (size) => size * Math.min(part, 0.95));
export const fileGot = (name: string, bytes: number) => count(name, (size) => Math.min(bytes / 1000, size * 0.95));

export function beginLoading() {
  if (state.phase !== "idle") return;
  started = performance.now();
  set({ phase: "loading", progress: Math.min(1, share()) });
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
    set({ phase: "arriving", progress: 1 });
  }, Math.max(0, DAWN_MS - (performance.now() - started), LIGHT_MS - (performance.now() - full)));
}

/** The UI comes in: the flight is nearly there, there is none, or the wait was long enough. */
export function settle() {
  stage("ready");
  if (state.phase !== "settled") set({ phase: "settled", progress: 1 });
}
