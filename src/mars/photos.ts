// The rover's photos of the sol on the clock, or at now its newest ones (worker/photos.ts picks them).
import { useLayoutEffect, useSyncExternalStore } from "react";
import type { RoverPhoto, SolPhotos } from "../../worker/photos";
import { useStore } from "../state/store";
import type { Stop } from "./ground";
import { stopOn } from "./ground";
import { isMoving } from "./time";
import { theRover } from "./rovers";
import { useSol } from "./useSol";

export type { RoverPhoto, SolPhotos };
export interface PhotoState { /** "now", or the sol. */ of: number | "now"; found: SolPhotos | null; failed: boolean }

/** Photos are asked for once the clock has stood on a sol this long and the ruler is still. */
const SETTLE = 300;
/** How long photos stand before they're asked for again. NASA gets new ones through the day. */
const FRESH = 600000, PART = 60000; // PART: when some of it didn't come
const had = new Map<string, { found: SolPhotos; since: number }>();
const key = (of: number | "now") => `${theRover().api}sol/${of}`;
let state: PhotoState = { of: "now", found: null, failed: false };
const listeners = new Set<() => void>();
const show = (s: PhotoState) => { state = s; listeners.forEach((l) => l()); };
/** Calls back just before the photos shown change. */
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePhotos = () => useSyncExternalStore(subscribe, () => state);

let asking: AbortController | null = null;
async function ask(of: number | "now") {
  asking?.abort();
  const mine = asking = new AbortController(), url = key(of);
  try {
    const r = await fetch(url, { signal: AbortSignal.any([mine.signal, AbortSignal.timeout(30000)]) });
    if (!r.ok) throw new Error(`Photos of ${of}: ${r.status}`);
    const found = await r.json() as SolPhotos;
    had.set(url, { found, since: Date.now() });
    // Asked again, the answer is mostly the same: nothing to change then.
    if (state.of === of && JSON.stringify(found) !== JSON.stringify(state.found)) show({ of, found, failed: false });
  } catch (e) {
    if (mine.signal.aborted || state.of !== of || state.found) return;
    console.warn("The rover's photos didn't load", e);
    show({ of, found: null, failed: true });
  }
}
/** Try again. */
export function retryPhotos() { show({ of: state.of, found: null, failed: false }); void ask(state.of); }

/** Keeps the photos with the clock. Once, in the Mars view. */
export function usePhotoLoader() {
  const sol = useSol(), now = useStore((s) => s.offsetMs === 0), of = now ? "now" : sol;
  // Before anything is drawn, or the other rover's would show for a moment.
  useLayoutEffect(() => {
    const old = had.get(key(of)), stale = () => { const h = had.get(key(of)); return !h || Date.now() - h.since > (h.found.whole ? FRESH : PART); };
    show({ of, found: old?.found ?? null, failed: false });
    let wait = 0;
    const soon = () => { wait = window.setTimeout(() => { if (isMoving()) soon(); else void ask(of); }, SETTLE); };
    if (stale()) soon();
    const again = window.setInterval(() => { if (!document.hidden && stale()) void ask(of); }, 60000);
    return () => { clearTimeout(wait); clearInterval(again); asking?.abort(); };
  }, [of]);
}

/** Where a photo was taken, if not where the rover is shown that sol: before or on that sol's drive, or since the last place NASA reported. */
export function takenAt(p: RoverPhoto, sol: number, stops: Stop[]): "before" | "during" | "unmapped" | null {
  if (p.site === null || p.drive === null) return null; // NASA doesn't say
  const last = stops[stops.length - 1], here = stopOn(stops, sol), is = (s: Stop) => (s.site === p.site && s.drive === p.drive) || s.was.some((n, i) => !(i % 2) && n === p.site && s.was[i + 1] === p.drive), then = stops.find(is);
  if (then && then.at.distanceTo(here.at) < 0.005) return null;
  if (p.site > last.site || (p.site === last.site && p.drive > last.drive)) return "unmapped";
  // It lands at (3, 0) and has no stop there; everything before its first drive is at the landing site.
  if (!then) return here === stops[0] ? null : "during";
  return then.sol < sol ? "before" : null;
}
