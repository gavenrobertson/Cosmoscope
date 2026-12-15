// Motion you can see that isn't the clock: the Sun's surface boiling, Earth's clouds drifting,
// Jupiter's bands churning (docs/plans/arrival-and-life.md, step 1). It runs on real seconds,
// sped up so it shows, not on the displayed time, and it holds still under reduced motion.
// Positions, times and every number on screen still follow the clock.
import * as THREE from "three";

const query = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
/** Follows the visitor's setting live, so turning reduced motion on mid-visit stops the scene at once. */
export const motion = { reduced: query?.matches ?? false };
query?.addEventListener("change", (e) => { motion.reduced = e.matches; });

/**
 * Seconds of motion so far, shared by every material that moves on its own (one uniform object,
 * updated once a frame). It only ever grows smoothly, so nothing jumps: it pauses under reduced
 * motion and while the tab is hidden, and never wraps.
 */
export const motionTime: THREE.IUniform<number> = { value: 0 };
/** The Sun's two cell layers as phases in radians, each kept within one turn so sin() stays exact. */
export const motionPhase: THREE.IUniform<THREE.Vector2> = { value: new THREE.Vector2() };

/** Earth's cloud deck drifts east over the ground: one turn in about 35 minutes. */
export const CLOUD_DRIFT = 0.003; // radians per second

/** The cloud deck's drift, in radians within one turn. */
export const cloudDrift = () => (motionTime.value * CLOUD_DRIFT) % (2 * Math.PI);

const TAU = 2 * Math.PI;
let last = -1;
export function tickMotion(nowMs: number) {
  const s = nowMs / 1000;
  // A frame after a long gap (a hidden tab) moves on by at most a quarter second.
  if (last >= 0 && !motion.reduced) motionTime.value += Math.min(Math.max(s - last, 0), 0.25);
  last = s;
  motionPhase.value.set((motionTime.value * 0.9) % TAU, (motionTime.value * 1.5) % TAU);
}
