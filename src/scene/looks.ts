// How each body looks. pole = IAU north pole, J2000 [RA, Dec] in degrees
// (Archinal et al. 2018). rot = sidereal rotation period in hours (negative = retrograde).
// Textures: Solar System Scope (CC BY 4.0, from NASA data) until NASA originals land.
import * as THREE from "three";
import type { BodyId } from "../lib/astro";

export interface Look {
  map: string;
  pole: [number, number];
  rot: number;
  night?: string;
  clouds?: string;
  ring?: string;
  atmo?: { color: [number, number, number]; power: number; strength: number };
}

export const LOOKS: Record<BodyId, Look> = {
  Sun: { map: "2k_sun.jpg", pole: [286.13, 63.87], rot: 609.1 },
  Mercury: { map: "2k_mercury.jpg", pole: [281.01, 61.42], rot: 1407.6 },
  Venus: { map: "2k_venus_atmosphere.jpg", pole: [272.76, 67.16], rot: -5832.5, atmo: { color: [1, 0.86, 0.6], power: 2.2, strength: 0.7 } },
  Earth: {
    map: "2k_earth_daymap.jpg", night: "2k_earth_nightmap.jpg", clouds: "2k_earth_clouds.jpg",
    pole: [0, 90], rot: 23.934, atmo: { color: [0.35, 0.6, 1], power: 3, strength: 1.3 },
  },
  Mars: { map: "2k_mars.jpg", pole: [317.68, 52.89], rot: 24.623, atmo: { color: [1, 0.62, 0.42], power: 4, strength: 0.45 } },
  Jupiter: { map: "2k_jupiter.jpg", pole: [268.06, 64.5], rot: 9.925 },
  Saturn: { map: "2k_saturn.jpg", pole: [40.59, 83.54], rot: 10.656, ring: "2k_saturn_ring_alpha.png" },
  Uranus: { map: "2k_uranus.jpg", pole: [257.31, -15.18], rot: -17.24, atmo: { color: [0.6, 0.9, 1], power: 3, strength: 0.5 } },
  Neptune: { map: "2k_neptune.jpg", pole: [299.36, 43.46], rot: 16.11, atmo: { color: [0.4, 0.6, 1], power: 3, strength: 0.6 } },
};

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

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
export function texture(name: string, color = true) {
  const key = `${name}:${color}`;
  let t = cache.get(key);
  if (!t) {
    t = loader.load(`/textures/${name}`);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    cache.set(key, t);
  }
  return t;
}

/** Fresnel rim, lit only on the day side (the Sun is at the origin). */
export function atmosphereMaterial(a: NonNullable<Look["atmo"]>) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(...a.color) }, uPower: { value: a.power }, uStrength: { value: a.strength } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vWN; varying vec3 vWP;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vWN = normalize(mat3(modelMatrix) * normal);
        vWP = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uPower; uniform float uStrength;
      varying vec3 vN; varying vec3 vV; varying vec3 vWN; varying vec3 vWP;
      void main() {
        float rim = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), uPower);
        float day = smoothstep(-0.35, 0.45, dot(normalize(vWN), normalize(-vWP)));
        gl_FragColor = vec4(uColor * rim * day * uStrength, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

/** Earth: city lights only where the Sun has set. */
export function earthMaterial(look: Look) {
  const m = new THREE.MeshStandardMaterial({
    map: texture(look.map), roughness: 0.9, metalness: 0,
    emissiveMap: texture(look.night!), emissive: new THREE.Color(1, 0.85, 0.6), emissiveIntensity: 1.6,
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vWN2; varying vec3 vWP2;\n" + sh.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\n vWN2 = normalize(mat3(modelMatrix) * objectNormal);\n vWP2 = (modelMatrix * vec4(transformed, 1.0)).xyz;"
    );
    sh.fragmentShader = "varying vec3 vWN2; varying vec3 vWP2;\n" + sh.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.12, -0.18, dot(normalize(vWN2), normalize(-vWP2)));"
    );
  };
  return m;
}

/** RingGeometry's default UVs are planar; the ring texture runs radially. */
export function ringGeometry(inner: number, outer: number) {
  const g = new THREE.RingGeometry(inner, outer, 160, 1);
  const pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
  }
  return g;
}
