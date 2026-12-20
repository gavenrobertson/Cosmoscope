import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { BODIES, scenePos } from "../lib/astro";
import { displayTime, subscribe } from "../state/store";
import { registry } from "./registry";
import { tickMotion } from "./motion";

/** Moves every body to its position for the displayed time. Runs before anything else each frame. */
export function Clockwork() {
  const last = useRef(-Infinity);
  const placed = useRef(new WeakSet<object>());
  const demand = useThree((s) => s.frameloop === "demand");
  const invalidate = useThree((s) => s.invalidate);

  // On-demand rendering (reduced motion): a frame for every store change (selection, scrubbing),
  // and one just after the displayed time has moved a second past the last move, so the bodies
  // move on (a timer can't fire early, so that frame always moves them). OrbitControls and
  // resizes ask for their own frames.
  useEffect(() => {
    if (!demand) return;
    let timer = 0;
    const tick = () => {
      invalidate();
      const due = last.current + 1000 - displayTime().getTime();
      timer = window.setTimeout(tick, Math.min(Math.max(due, 0), 1000) + 20);
    };
    tick();
    const unsubscribe = subscribe(() => invalidate());
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [demand, invalidate]);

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
