import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CRAFT_IDS, kmToScene, type CraftId } from "../lib/astro";
import { craftDay, craftKm, pathOf } from "../lib/spacecraft";
import { tokenColor } from "../lib/oklch";
import { displayTime, getState, useStore } from "../state/store";
import { inbound } from "../state/arrival";
import { reveal } from "./exposure";
import { motion } from "./motion";
import { registry } from "./registry";

const YEAR = 365.25;
/** Each step along a path is at most this share of the time it would take to cross to the Sun, or this many days. */
const STEP = 0.05, STEP_DAYS = 20;

interface Track { days: Float64Array; line: THREE.Line; xyz: Float32Array; mat: THREE.LineBasicMaterial; moved: number }

/** The whole path as a line, in steps short enough to look curved: Parker's swings round the Sun need hours, Voyager's cruise weeks. */
function track(id: CraftId): Track {
  const p = pathOf(id)!.points, from = p[0], to = p[p.length - 7], days: number[] = [], xyz: number[] = [];
  const a: [number, number, number] = [0, 0, 0], b: [number, number, number] = [0, 0, 0], s: [number, number, number] = [0, 0, 0];
  for (let t = from; ; ) {
    craftKm(id, t, a);
    days.push(t);
    xyz.push(...kmToScene(a, s));
    if (t >= to) break;
    craftKm(id, Math.min(to, t + 0.01), b);
    const v = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.01; // km a day
    t = Math.min(to, t + Math.min(STEP_DAYS, Math.max(0.01, (STEP * Math.hypot(...a)) / Math.max(v, 1))));
  }
  const arr = new Float32Array(xyz);
  const mat = new THREE.LineBasicMaterial({ color: tokenColor("--scene-orbit"), transparent: true, opacity: 0 });
  const line = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(arr.slice(), 3)), mat);
  line.frustumCulled = false; // its last point moves with the craft
  return { days: new Float64Array(days), line, xyz: arr, mat, moved: -1 };
}

/** The last index at or before t. */
function before(days: Float64Array, t: number) {
  let lo = 0, hi = days.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (days[mid] <= t) lo = mid; else hi = mid; }
  return days[hi] <= t ? hi : lo;
}

/** The spacecraft's paths: the last year of each, and all of the followed one's since launch, with a tick a year. */
export function SpacecraftPaths() {
  const on = useStore((s) => s.layers.spacecraft && s.crafts === "ready");
  // Built the first time the layer is on, then kept.
  const kept = useRef<ReturnType<typeof build> | null>(null);
  const built = useMemo(() => (on ? (kept.current ??= build()) : kept.current), [on]);
  useEffect(() => {
    registry.craftTicks = built?.ticks ?? null;
    return () => { registry.craftTicks = null; };
  }, [built]);

  useFrame(() => {
    if (!built) return;
    const { selected } = getState(), day = craftDay(displayTime()), k = motion.reduced ? 1 : 0.08;
    let ticked = false;
    for (const id of CRAFT_IDS) {
      const c = registry.crafts[id], { days, line, xyz, mat } = built.tracks[id], own = id === selected;
      const fade = built.fade[id] += ((c.flying ? (registry.closeUp ? 0.12 : own ? 0.9 : 0.55) : 0) - built.fade[id]) * k;
      mat.opacity = fade * reveal.k.value * THREE.MathUtils.smoothstep(inbound.k, 0.7, 1);
      line.visible = mat.opacity > 0.01;
      if (!c.flying) continue;
      // From a year ago, or for the followed one from launch, to where the craft is: the point after the last whole
      // step is moved there, and put back when the clock moves on.
      const pos = line.geometry.getAttribute("position") as THREE.BufferAttribute, arr = pos.array as Float32Array;
      const t = built.tracks[id];
      const end = Math.min(before(days, day) + 1, days.length - 1), start = own ? 0 : before(days, day - YEAR);
      if (t.moved >= 0) arr.set(xyz.subarray(t.moved * 3, t.moved * 3 + 3), t.moved * 3);
      c.position.toArray(arr, end * 3);
      t.moved = end;
      pos.needsUpdate = true;
      line.geometry.setDrawRange(start, end - start + 1);
      if (own) { drawTicks(built, id, day); built.tickMat.opacity = mat.opacity; ticked = true; }
    }
    built.ticks.visible = ticked;
  });
  return built ? <primitive object={built.group} /> : null;
}

const MOST_TICKS = 130;
function build() {
  const group = new THREE.Group();
  const tracks = Object.fromEntries(CRAFT_IDS.map((id) => { const t = track(id); group.add(t.line); return [id, t]; })) as unknown as Record<CraftId, Track>;
  const tickMat = new THREE.LineBasicMaterial({ color: tokenColor("--scene-tick"), transparent: true, opacity: 0 });
  const tickPos = new THREE.BufferAttribute(new Float32Array(MOST_TICKS * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const ticks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", tickPos), tickMat);
  ticks.geometry.setDrawRange(0, 0);
  ticks.frustumCulled = false;
  group.add(ticks);
  return { group, tracks, ticks, tickMat, tickPos, fade: Object.fromEntries(CRAFT_IDS.map((id) => [id, 0])) as Record<CraftId, number>, drawn: "" };
}

const at: [number, number, number] = [0, 0, 0], p = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
/** A tick for each year since launch, across the path and level with the planets' orbits, longer the farther out it is. */
function drawTicks(built: ReturnType<typeof build>, id: CraftId, day: number) {
  const from = built.tracks[id].days[0], years = Math.min(MOST_TICKS, Math.floor((day - from) / YEAR)), key = `${id}${years}`;
  if (built.drawn === key) return;
  built.drawn = key;
  const arr = built.tickPos.array as Float32Array;
  for (let y = 1; y <= years; y++) {
    const t = from + y * YEAR;
    p.set(...kmToScene(craftKm(id, t)!, at));
    dir.set(...kmToScene(craftKm(id, t - 0.5)!, at)).sub(p).cross(up).setLength(Math.max(0.22, p.length() * 0.004));
    p.clone().add(dir).toArray(arr, (y - 1) * 6);
    p.sub(dir).toArray(arr, (y - 1) * 6 + 3);
  }
  built.tickPos.needsUpdate = true;
  built.ticks.geometry.setDrawRange(0, years * 2);
}
