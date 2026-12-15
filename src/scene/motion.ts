// Motion you can see that isn't the clock: the Sun's surface boiling, Earth's clouds drifting,
// the giant planets' bands churning (docs/plans/arrival-and-life.md, step 1). It runs on real
// seconds, sped up so it shows, not on the displayed time, and it stops under reduced motion.
// Positions, times and every number on screen still follow the clock.
import * as THREE from "three";

export const motionReduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Shared by every material that moves on its own: one uniform object, updated once a frame. */
export const motionTime: THREE.IUniform<number> = { value: 0 };

/** Earth's cloud deck drifts east over the ground: one turn in about 17 minutes. */
export const CLOUD_DRIFT = 0.006; // radians per second

export function tickMotion(nowMs: number) {
  // Wrapped well before float precision matters in the shaders (about 2 hours).
  if (!motionReduced) motionTime.value = (nowMs / 1000) % 7200;
}
