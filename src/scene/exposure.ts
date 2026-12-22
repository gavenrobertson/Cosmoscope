import type { IUniform } from "three";
import { sceneIn } from "../state/arrival";
import { getState } from "../state/store";
import { motion } from "./motion";

// How the scene's "camera" responds to the Sun: set each frame from the Sun's distance (Body.tsx),
// read by the bloom pass (Effects.tsx). Close to the Sun a camera stops down, so its glow would
// otherwise wash the whole frame.
// sunFills: the Sun's disk covers the whole frame. It is then the heaviest thing to draw, every pixel
// running its cell noise, so the scene renders at a lower pixel ratio (Effects.tsx).
// sunNear: the closest the camera may come to the Sun, in Sun radii (CameraRig.tsx: its whole disk
// still fits the free band). Its close-up exposure and bloom are set for that distance.
export const exposure = { bloom: 0.12, sunFills: false, sunNear: 1.5 };

/**
 * The page-load reveal (DESIGN.md Motion): the Sun first, then the orbits and planets, then the UI.
 * What holds and starts it is in src/state/arrival.ts. k is the planets' and orbits' share of their
 * brightness, which follows the flight in, or the planet labels' fade where there's none (Body.tsx).
 */
export const reveal: { k: IUniform<number> } = { k: { value: 0 } };

/** The scene is in, or has failed: start the way in. A link to a body (its flight isn't the first) goes straight there. */
export function sceneReady() {
  sceneIn(!motion.reduced && getState().flight.id === 0);
}
