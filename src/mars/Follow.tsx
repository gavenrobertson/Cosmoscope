import { useLayoutEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { motion } from "../scene/motion";
import { stopOn, type Ground } from "./ground";
import { solShown } from "./time";

/** Where the rover's marker is: on the route, on its way to where the rover was on the sol shown. */
export const rover = { at: new THREE.Vector3(), km: 0, /** The points of the route it has passed. */ passed: 0, /** How far the ground has faded in, 0 to 1 (Terrain): the route comes in with it. */ groundIn: 0 };

/** Puts the marker this far along the route. */
function put({ track }: Ground, km: number) {
  let lo = 0, hi = track.km.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (track.km[m] <= km) lo = m; else hi = m - 1; }
  const next = Math.min(lo + 1, track.km.length - 1), gap = track.km[next] - track.km[lo], k = gap > 0 ? (km - track.km[lo]) / gap : 0, p = track.at;
  rover.km = km;
  rover.passed = lo;
  rover.at.set(p[3 * lo] + (p[3 * next] - p[3 * lo]) * k, p[3 * lo + 1] + (p[3 * next + 1] - p[3 * lo + 1]) * k, p[3 * lo + 2] + (p[3 * next + 2] - p[3 * lo + 2]) * k);
}

/** Moves the marker along the route after the clock. First in the scene, so the route and the camera see where it is this frame. */
export function Follow({ ground }: { ground: Ground }) {
  const invalidate = useThree((s) => s.invalidate);
  const goal = () => ground.track.km[stopOn(ground.stops, solShown()).point];
  useLayoutEffect(() => put(ground, goal()), [ground]);
  useFrame((_, dt) => {
    const to = goal(), left = to - rover.km;
    if (left === 0) return;
    // It closes most of the way in a third of a second, so it stays under a finger on the ruler; under reduced motion it's just there.
    put(ground, motion.reduced || Math.abs(left) < 0.002 ? to : rover.km + left * (1 - Math.exp(-Math.min(dt, 0.05) * 8)));
    invalidate();
  });
  return null;
}
