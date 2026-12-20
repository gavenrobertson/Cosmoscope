// How each body looks. pole = IAU north pole, J2000 [RA, Dec] in degrees
// (Archinal et al. 2018). rot = sidereal rotation period in hours (negative = retrograde); the
// globes turn by the IAU rotation model in Body.tsx, so only Venus's cloud deck spins at this rate.
// Maps come from scripts/build-textures.mjs; sources and credits are listed there.
import * as THREE from "three";
import type { BodyId } from "../lib/astro";
import type { Shading } from "./shaders";

export interface Look {
  pole: [number, number];
  rot: number;
  shading: Shading;
  /** Minnaert exponent (gas giants). */
  minnaert?: number;
  /** Share of Lommel–Seeliger (rocky bodies). */
  lunar?: number;
  /** Day-side limb haze color; its length sets the strength. */
  haze?: [number, number, number];
  /** Normal map strength, if the body has one (relief is exaggerated at build: ×3 Mars, ×1.5 Mercury). */
  normal?: number;
  /** Earth only: night lights, clouds and ocean mask; the color map follows the month shown. */
  earth?: boolean;
  /** Ring radii in body radii. */
  ring?: [number, number];
  /** Air shell: color, strength, and its radius in body radii (thin air, thin shell). */
  atmo?: { color: [number, number, number]; strength: number; scale: number };
  /** The bands churn slowly (Jupiter; Saturn's are too soft to show it). */
  flow?: boolean;
  /** Flattening, (equatorial - polar) / equatorial radius; only the gas giants' shows. */
  flat?: number;
  /** Largest color map tier to load, in texels across, if smaller than the device's. */
  maxMap?: number;
}

export const LOOKS: Record<BodyId, Look> = {
  // The Sun's surface is drawn in the shader; its map is only a faint large-scale mottling. At its
  // closest view (the disk filling the free band) the 1k and 4k maps render the same, 2x screens too.
  Sun: { pole: [286.13, 63.87], rot: 609.1, shading: "sun", maxMap: 1024 },
  Mercury: { pole: [281.01, 61.42], rot: 1407.6, shading: "rocky", lunar: 0.85, normal: 1 },
  // rot is the cloud tops' period (about 4 days, super-rotating): the map is the cloud deck, not the ground.
  Venus: {
    pole: [272.76, 67.16], rot: -96, shading: "giant", minnaert: 1.05, haze: [0.42, 0.38, 0.3],
    atmo: { color: [1, 0.86, 0.62], strength: 0.5, scale: 1.03 },
  },
  Earth: {
    pole: [0, 90], rot: 23.934, shading: "earth", normal: 0.7, earth: true, haze: [0.2, 0.36, 0.7],
    atmo: { color: [0.35, 0.6, 1], strength: 1.1, scale: 1.022 },
  },
  Mars: {
    pole: [317.68, 52.89], rot: 24.623, shading: "rocky", lunar: 0.55, normal: 1, haze: [0.3, 0.2, 0.14],
    atmo: { color: [1, 0.7, 0.5], strength: 0.18, scale: 1.01 },
  },
  Jupiter: { pole: [268.06, 64.5], rot: 9.925, shading: "giant", minnaert: 1.15, haze: [0.16, 0.14, 0.12], flow: true, flat: 0.0649 },
  Saturn: { pole: [40.59, 83.54], rot: 10.656, shading: "giant", minnaert: 1.12, haze: [0.18, 0.16, 0.12], ring: [1.24, 2.27], flat: 0.098 },
  Uranus: {
    pole: [257.31, -15.18], rot: -17.24, shading: "giant", minnaert: 1.2, haze: [0.3, 0.45, 0.48],
    atmo: { color: [0.6, 0.9, 1], strength: 0.4, scale: 1.02 },
  },
  Neptune: {
    pole: [299.36, 43.46], rot: 16.11, shading: "giant", minnaert: 1.2, haze: [0.18, 0.28, 0.6],
    atmo: { color: [0.4, 0.6, 1], strength: 0.5, scale: 1.02 },
  },
};

/** Manifest key of a body's color map. Earth's follows the month on the clock (Blue Marble monthly maps). */
export function colorKey(id: BodyId, month: number) {
  return id === "Earth" ? `Earth/color-${String(month + 1).padStart(2, "0")}` : `${id}/color`;
}

export const DEG = Math.PI / 180;
export const OBLIQUITY = 23.4393 * DEG;

/** Equatorial J2000 unit vector -> scene (ecliptic, y up). */
export function eqToScene([x, y, z]: [number, number, number]) {
  const c = Math.cos(OBLIQUITY), s = Math.sin(OBLIQUITY);
  return new THREE.Vector3(x, -s * y + c * z, -(c * y + s * z));
}
export function poleToScene([ra, dec]: [number, number]) {
  const a = ra * DEG, d = dec * DEG;
  return eqToScene([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]);
}

/** A ring in the body's equatorial plane (y = 0), with UVs running outward. */
export function ringGeometry(inner: number, outer: number, segments = 512) {
  const g = new THREE.RingGeometry(inner, outer, segments, 1);
  const pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}
