import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BODIES, scenePos } from "../lib/astro";
import { DAY } from "../lib/day";
import { tokenColor } from "../lib/oklch";
import { displayTime, getState } from "../state/store";
import { inbound } from "../state/arrival";
import { exposure, reveal } from "./exposure";
import { motion } from "./motion";
import { registry } from "./registry";

const TICK_DAYS = 30;

/** Orbit hairlines plus the motif: one tick per day, 30 days either side of the shown day. */
export function Orbits() {
  const { group, items, orbitMat, tickMat } = useMemo(() => {
    const orbitMat = new THREE.LineBasicMaterial({ color: tokenColor("--scene-orbit"), transparent: true, opacity: 0.55 });
    const tickMat = new THREE.LineBasicMaterial({ color: tokenColor("--scene-tick"), transparent: true, opacity: 0.9 });
    const group = new THREE.Group();
    const t0 = Date.now();
    const items = BODIES.filter((b) => b.period).map((b) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 240; i++) pts.push(new THREE.Vector3(...scenePos(b.id, new Date(t0 + (i / 240) * b.period * DAY))));
      const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
      // One buffer per body, rewritten in place each day: only the kept ticks are drawn (drawRange).
      const pos = new THREE.BufferAttribute(new Float32Array((2 * TICK_DAYS + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage);
      const ticks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", pos), tickMat);
      ticks.geometry.setDrawRange(0, 0);
      // The ticks move every day but a bounding sphere is computed once, so culling would test a stale arc.
      ticks.frustumCulled = false;
      group.add(orbit, ticks);
      // Tick positions by day number: scrubbing a day only computes the day that came into the window.
      return { def: b, orbit, ticks, pos, cache: new Map<number, [number, number, number]>() };
    });
    return { group, items, orbitMat, tickMat };
  }, []);
  useEffect(() => {
    registry.ticks = items.map((i) => i.ticks);
    return () => { registry.ticks = []; };
  }, [items]);

  const lastDay = useRef<number | null>(null);
  const lastDrawn = useRef(0);
  const whole = useRef(false);
  // Their opacities before the reveal's share (exposure.ts): the orbits fade in with the planets.
  const fade = useRef({ orbit: 0.55, tick: 0.9 }).current;
  useFrame(({ camera }) => {
    const t = displayTime();
    const day = Math.floor(t.getTime() / DAY);
    // Bodies are drawn larger from far off (Body.tsx), so the gap their ticks leave follows the camera, in steps.
    const drawn = BODIES.reduce((n, b) => n + (registry.bodies[b.id]?.drawn ?? 0), 0);
    if (day !== lastDay.current || Math.abs(drawn - lastDrawn.current) > 0.1 * lastDrawn.current) {
      lastDay.current = day;
      lastDrawn.current = drawn;
      for (const { def, ticks, pos, cache } of items) {
        const arr = pos.array as Float32Array;
        let n = 0;
        // The body marks today; ticks on or next to its (enlarged) disk would read as rings.
        const [bx, by, bz] = scenePos(def.id, t);
        const gap = (registry.bodies[def.id]?.drawn ?? def.radius) * 1.8;
        for (let d = -TICK_DAYS; d <= TICK_DAYS; d++) {
          let p = cache.get(day + d);
          if (!p) cache.set(day + d, (p = scenePos(def.id, new Date((day + d) * DAY))));
          const [x, y, z] = p;
          if (Math.hypot(x - bx, y - by, z - bz) < gap) continue;
          const r = Math.hypot(x, z) || 1;
          const len = d === 0 ? 0.55 : d % 10 === 0 ? 0.38 : 0.22;
          arr[n++] = x - (x / r) * len; arr[n++] = y; arr[n++] = z - (z / r) * len;
          arr[n++] = x + (x / r) * len; arr[n++] = y; arr[n++] = z + (z / r) * len;
        }
        for (const k of cache.keys()) if (k < day - TICK_DAYS || k > day + TICK_DAYS) cache.delete(k);
        pos.needsUpdate = true;
        ticks.geometry.setDrawRange(0, n / 3);
      }
    }
    // Close to a body, its own orbit and ticks would cut across the view; the other
    // orbits fade back, since near the ecliptic they streak across the close-up.
    let closeUp = false;
    for (const { def, orbit, ticks } of items) {
      const h = registry.bodies[def.id];
      // Within 30 radii, or where a thin band frames the followed planet from further than that.
      const held = !!h && !!registry.framed && !!registry.controls && registry.controls.target.distanceTo(h.group.position) < def.radius;
      const near = !!h && inbound.k >= 1 && camera.position.distanceTo(h.group.position) < Math.max(def.radius * 30, held ? registry.framed * 1.05 : 0);
      orbit.visible = ticks.visible = !near;
      closeUp ||= near;
    }
    // On the flight in, each planet draws its own orbit, from where it is and the way it goes, Mercury first.
    if (inbound.k < 1 || !whole.current) {
      items.forEach(({ orbit }, i) => {
        const k = THREE.MathUtils.smootherstep(inbound.k, 0.22 + i * 0.045, 0.62 + i * 0.045);
        orbit.geometry.setDrawRange(0, Math.ceil(k * 241));
      });
      whole.current = inbound.k >= 1;
    }
    // Beside the Sun they step back too, and their ticks go: Mercury's would ring it and cross the clock.
    const atSun = inbound.k >= 1 && !!registry.controls && registry.controls.target.lengthSq() < 1 && camera.position.length() < BODIES[0].radius * exposure.sunNear * 2;
    closeUp ||= atSun;
    // While a pulse of light crosses, too, and their ticks go: its own are the ones to read.
    const crossing = getState().crossing !== null;
    closeUp ||= crossing;
    registry.closeUp = closeUp;
    const k = motion.reduced ? 1 : 0.08;
    fade.orbit += ((closeUp ? 0.12 : 0.55) - fade.orbit) * k;
    fade.tick += ((crossing || atSun ? 0 : closeUp ? 0.2 : 0.9) - fade.tick) * k;
    orbitMat.opacity = fade.orbit * reveal.k.value;
    if (fade.tick < 0.01) for (const { ticks } of items) ticks.visible = false;
    tickMat.opacity = fade.tick * reveal.k.value * THREE.MathUtils.smoothstep(inbound.k, 0.7, 1);
  });
  return <primitive object={group} />;
}
