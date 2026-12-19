import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BODIES, DAY, scenePos } from "../lib/astro";
import { tokenColor } from "../lib/oklch";
import { displayTime } from "../state/store";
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
      const ticks = new THREE.LineSegments(new THREE.BufferGeometry(), tickMat);
      group.add(orbit, ticks);
      return { def: b, orbit, ticks };
    });
    return { group, items, orbitMat, tickMat };
  }, []);
  useEffect(() => {
    registry.ticks = items.map((i) => i.ticks);
    return () => { registry.ticks = []; };
  }, [items]);

  const lastDay = useRef<number | null>(null);
  useFrame(({ camera }) => {
    const t = displayTime();
    const day = Math.floor(t.getTime() / DAY);
    if (day !== lastDay.current) {
      lastDay.current = day;
      for (const { def, ticks } of items) {
        const arr: number[] = [];
        // The body marks today; ticks on or next to its (enlarged) disk would read as rings.
        const [bx, by, bz] = scenePos(def.id, new Date(t.getTime()));
        for (let d = -TICK_DAYS; d <= TICK_DAYS; d++) {
          const [x, y, z] = scenePos(def.id, new Date((day + d) * DAY));
          if (Math.hypot(x - bx, y - by, z - bz) < def.radius * 1.8) continue;
          const r = Math.hypot(x, z) || 1;
          const len = d === 0 ? 0.55 : d % 10 === 0 ? 0.38 : 0.22;
          arr.push(x - (x / r) * len, y, z - (z / r) * len, x + (x / r) * len, y, z + (z / r) * len);
        }
        ticks.geometry.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
      }
    }
    // Close to a body, its own orbit and ticks would cut across the view; the other
    // orbits fade back, since near the ecliptic they streak across the close-up.
    let closeUp = false;
    for (const { def, orbit, ticks } of items) {
      const h = registry.bodies[def.id];
      const near = !!h && camera.position.distanceTo(h.group.position) < def.radius * 30;
      orbit.visible = ticks.visible = !near;
      closeUp ||= near;
    }
    const k = motion.reduced ? 1 : 0.08;
    orbitMat.opacity += ((closeUp ? 0.12 : 0.55) - orbitMat.opacity) * k;
    tickMat.opacity += ((closeUp ? 0.2 : 0.9) - tickMat.opacity) * k;
  });
  return <primitive object={group} />;
}
