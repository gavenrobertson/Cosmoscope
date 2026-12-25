// Camera paths. Every flight starts and ends at rest: one ease in and out in time, over a path that
// pans and zooms as one movement, so a planet neither rushes past nor arrives all at once.
import * as THREE from "three";

export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2);

/** Gentler through the middle, for the long flight in: the whole sky turns with it. */
export const drift = (k: number) => (1 - Math.cos(Math.PI * k)) / 2;

/**
 * The flight in: down from far to near, among the inner planets, then back up to the overview. At rest in
 * distance at the turn, while the angle keeps going, so it swings round the Sun.
 */
export const DIVE = 0.58;
export const divePath = (far: number, near: number, home: number) => (k: number) =>
  k < DIVE ? far * (near / far) ** drift(k / DIVE) : near * (home / near) ** drift((k - DIVE) / (1 - DIVE));

const RHO = 1.3;
/**
 * From distance d0 to d1 while the point looked at moves `travel` (van Wijk and Nuij, "Smooth and efficient
 * zooming and panning", 2003): between two far-apart planets it draws back to show the way, then closes in.
 * Gives the share of the travel done and the distance, for s from 0 to 1.
 */
export function zoomPath(d0: number, d1: number, travel: number): (s: number) => [number, number] {
  const w0 = d0 * 0.7, w1 = d1 * 0.7, r2 = RHO * RHO; // what a 38° lens takes in at that distance
  if (travel < 1e-3 * Math.min(d0, d1)) return (s) => [s, d0 * (d1 / d0) ** s];
  const b = (w: number, sign: number) => (w1 * w1 - w0 * w0 + sign * r2 * r2 * travel * travel) / (2 * w * r2 * travel);
  const r = (x: number) => Math.log(Math.sqrt(x * x + 1) - x);
  const r0 = r(b(w0, 1)), S = r(b(w1, -1)) - r0; // S is the path's length times rho
  return (s) => {
    if (s >= 1) return [1, d1];
    const x = s * S + r0;
    return [(w0 / r2) * (Math.cosh(r0) * Math.tanh(x) - Math.sinh(r0)) / travel, (d0 * Math.cosh(r0)) / Math.cosh(x)];
  };
}

const s0 = new THREE.Spherical(), s1 = new THREE.Spherical();
/**
 * The direction seen from, turned round the vertical the short way and tilted, so the horizon never rolls. A path
 * replacing another mid-flight (last) keeps going round the way that one went.
 */
export function turnPath(from: THREE.Vector3, to: THREE.Vector3, last?: { round: number }) {
  s0.setFromVector3(from); s1.setFromVector3(to);
  const a = { theta: s0.theta, phi: s0.phi }, dPhi = s1.phi - s0.phi;
  const way = last?.round ?? 0, round = way + THREE.MathUtils.euclideanModulo(s1.theta - s0.theta - way + Math.PI, 2 * Math.PI) - Math.PI;
  return Object.assign((e: number, dist: number, out: THREE.Vector3) => out.setFromSphericalCoords(dist, a.phi + dPhi * e, a.theta + round * e), { round });
}
