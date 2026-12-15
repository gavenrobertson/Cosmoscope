import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BODIES, scenePos } from "../lib/astro";
import { displayTime } from "../state/store";
import { registry } from "./registry";

/** Moves every body to its position for the displayed time. Runs before anything else each frame. */
export function Clockwork() {
  const last = useRef(-Infinity);
  useFrame(() => {
    const t = displayTime();
    const move = Math.abs(t.getTime() - last.current) >= 1000;
    if (move) last.current = t.getTime();
    for (const b of BODIES) {
      const h = registry.bodies[b.id];
      if (!h) continue;
      if (move) h.group.position.set(...scenePos(b.id, t));
      h.setTime(t);
    }
  }, -2);
  return null;
}
