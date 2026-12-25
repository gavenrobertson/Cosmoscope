// Light on its way to Earth (docs/plans/light-delay.md): where it is now, and how long a crossing takes.
import { C_KMS, helioKm, kmToScene, readout, type TargetId } from "./astro";

type Km = [number, number, number];
/** Light that leaves on a given moment: from where, to where Earth will be, and the seconds between. */
export interface Crossing { from: Km; to: Km; sec: number }

/** Where the light on the line comes from: the selected body, or for Earth, the Sun. */
export const sourceOf = (id: TargetId): TargetId => (id === "Earth" ? "Sun" : id);
/** The crossing of light leaving then, or null if a spacecraft isn't on its path. */
export function crossing(id: TargetId, leaves: Date): Crossing | null {
  const from = helioKm(sourceOf(id), leaves);
  if (!from) return null;
  let sec = 0, to = from;
  // Earth moves while the light is on its way: aim at where it will be. Each round is about 10,000 times closer.
  for (let i = 0; i < 4; i++) {
    to = helioKm("Earth", new Date(leaves.getTime() + sec * 1000))!;
    sec = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / C_KMS;
  }
  return { from, to, sec };
}

/** Every bit of light between a body and Earth at one moment: the newest at the body, the oldest at Earth. */
export interface Stream {
  /** Seconds the light arriving now has been on its way. */
  sec: number;
  /** Where light that left at this time (ms) is now, in scene units. */
  at(left: number, out?: Km): Km;
}
export function stream(id: TargetId, date: Date): Stream | null {
  const r = readout(id, date), now = date.getTime();
  if (!r) return null;
  const ms = r.lightSec * 1000, nodes = [now - ms, now - ms / 2, now].map((t) => crossing(id, new Date(t)));
  const [a, b, c] = nodes;
  if (!a || !b || !c) return null;
  return {
    sec: r.lightSec,
    // Both ends move smoothly, so a parabola through three crossings gives all those between.
    at(left, out = [0, 0, 0]) {
      const u = Math.min(1, Math.max(0, (left - now + ms) / ms));
      const ka = 2 * (u - 0.5) * (u - 1), kb = 4 * u * (1 - u), kc = 2 * u * (u - 0.5);
      const k = Math.min(1, ((1 - u) * r.lightSec) / (ka * a.sec + kb * b.sec + kc * c.sec));
      const p: Km = [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        const from = ka * a.from[i] + kb * b.from[i] + kc * c.from[i];
        p[i] = from + (ka * a.to[i] + kb * b.to[i] + kc * c.to[i] - from) * k;
      }
      // The Sun's centre has no direction to scale along.
      return Math.hypot(...p) < 1 ? ((out[0] = out[1] = out[2] = 0), out) : kmToScene(p, out);
    },
  };
}

const gap = (a: Km, b: Km) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** How long the line is as drawn, end to end. */
export const span = (s: Stream, now: number) => gap(s.at(now), s.at(now - s.sec * 1000));
/**
 * The line, as times the light left: split until no piece strays from the light's path by more than this share of
 * the line's length, so it's as smooth beside the Sun, where the scale bends it, as far out, where it's straight.
 */
const STRAY = 0.0003, PIECES = 8, DEEPEST = 10;
export function lineTimes(s: Stream, date: Date, most: number) {
  const now = date.getTime(), first = now - s.sec * 1000, times = [first], stray = STRAY * span(s, now);
  const split = (a: number, pa: Km, b: number, pb: Km, depth: number) => {
    const mid = (a + b) / 2, pm = s.at(mid), l = gap(pa, pb) || 1;
    const k = Math.min(1, Math.max(0, pm.reduce((n, v, i) => n + (v - pa[i]) * (pb[i] - pa[i]), 0) / (l * l)));
    if (depth < DEEPEST && times.length < most - 1 && gap(pm, pa.map((v, i) => v + (pb[i] - v) * k) as Km) > stray) {
      split(a, pa, mid, pm, depth + 1);
      split(mid, pm, b, pb, depth + 1);
    } else times.push(b);
  };
  for (let i = 0; i < PIECES; i++) {
    const a = first + ((now - first) * i) / PIECES, b = i === PIECES - 1 ? now : first + ((now - first) * (i + 1)) / PIECES;
    split(a, s.at(a), b, s.at(b), 0);
  }
  return times.length > most ? [...times.slice(0, most - 1), now] : times;
}

/** The ticks' spacing in seconds, and in words: at most 60 or so on a line. */
export function tickUnit(sec: number): { sec: number; words: string } {
  return sec < 3600 ? { sec: 60, words: "a minute" } : sec < 36000 ? { sec: 600, words: "ten minutes" } : { sec: 3600, words: "an hour" };
}

/** How many times faster the clock runs, so a crossing lasts 5 to 17 seconds. */
const SPEEDS = [1, 3, 10, 30, 60, 100, 300, 1000, 3000, 10000], WATCH = 10;
export const speedFor = (sec: number) => SPEEDS.reduce((best, x) => (Math.abs(Math.log(sec / x / WATCH)) < Math.abs(Math.log(sec / best / WATCH)) ? x : best));
