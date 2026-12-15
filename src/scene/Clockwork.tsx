import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BODIES, scenePos } from "../lib/astro";
import { displayTime } from "../state/store";
import { registry } from "./registry";
import { tickMotion } from "./motion";

/** Moves every body to its position for the displayed time. Runs before anything else each frame. */
export function Clockwork() {
  const last = useRef(-Infinity);
  const placed = useRef(new WeakSet<object>());
  useFrame(() => {
    tickMotion(performance.now());
    const t = displayTime();
    const move = Math.abs(t.getTime() - last.current) >= 1000;
    if (move) last.current = t.getTime();
    for (const b of BODIES) {
      const h = registry.bodies[b.id];
      if (!h) continue;
      // A body that just mounted is placed at once, not at the next whole second.
      if (move || !placed.current.has(h)) {
        h.group.position.set(...scenePos(b.id, t));
        placed.current.add(h);
      }
      h.setTime(t);
    }
  }, -2);
  return null;
}
