import { use, useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BODIES, siderealHours, type BodyDef, type BodyId } from "../lib/astro";
import { displayTime } from "../state/store";
import { LOOKS, DEG, poleToScene, ringGeometry, colorKey } from "./looks";
import { planetMaterial, cloudMaterial, ringMaterial, atmosphereMaterial, coronaMaterial, coronaReach, bindSpace, setNormalMap } from "./shaders";
import { cloudDrift, motion } from "./motion";
import { exposure } from "./exposure";
import { initTextures, loadMap, loadPng, releaseMap, pickTier, hasMap, isMissing, maxTier, OVERVIEW } from "./textures";
import { registry, type DetailLevel } from "./registry";

const SEGMENTS = { overview: [64, 32], high: [256, 128] } as const;

// Overview maps for every body, loaded before the scene shows (the reveal never shows a blank planet).
// A map that fails to load comes back as the gray stand-in, so this never rejects.
type Overview = { month: number; color: Map<string, THREE.Texture>; night: THREE.Texture; clouds: THREE.Texture; ring?: THREE.Texture };
let overview: { gl: THREE.WebGLRenderer; maps: Promise<Overview> } | null = null;
function loadOverview(gl: THREE.WebGLRenderer) {
  if (overview?.gl === gl) return overview.maps;
  const maps = initTextures(gl).then(async () => {
    const month = displayTime().getUTCMonth();
    const keys = BODIES.map((b) => colorKey(b.id, month));
    const tier = (k: string) => loadMap(k, pickTier(k, OVERVIEW));
    const [colors, night, clouds, ring] = await Promise.all([
      Promise.all(keys.map(tier)),
      tier("Earth/night"),
      tier("Earth/clouds"),
      loadPng("/textures/Saturn/ring.png"),
    ]);
    return { month, color: new Map(keys.map((k, i) => [k, colors[i]])), night, clouds, ring };
  });
  overview = { gl, maps };
  return maps;
}

/** Every body. Suspends until the overview maps are in. */
export function Bodies() {
  const gl = useThree((s) => s.gl);
  const maps = use(loadOverview(gl));
  // After the camera rig (-1), before the composer renders (1).
  useFrame(({ camera }) => {
    for (const h of Object.values(registry.bodies)) h?.frame?.(camera);
  }, 0);
  return BODIES.map((b) => <Body key={b.id} def={b} maps={maps} />);
}

interface Slot { key: string; size: number }

function buildBody(def: BodyDef, maps: Overview) {
  const look = LOOKS[def.id];
  const group = new THREE.Group();   // placed on the orbit
  const tilt = new THREE.Group();    // axis along the IAU pole
  tilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), poleToScene(look.pole));
  const spin = new THREE.Group();    // rotation about the pole
  group.add(tilt);
  tilt.add(spin);

  // Starts on the month the overview loaded; setTime catches up if the clock is elsewhere now.
  let month = maps.month;
  const geometries = new Map<DetailLevel, THREE.SphereGeometry>();
  const sphere = (level: DetailLevel) => {
    let g = geometries.get(level);
    if (!g) geometries.set(level, (g = new THREE.SphereGeometry(def.radius, ...SEGMENTS[level])));
    return g;
  };

  const ringR = look.ring && [look.ring[0] * def.radius, look.ring[1] * def.radius] as const;
  const material = planetMaterial({
    shading: look.shading,
    map: maps.color.get(colorKey(def.id, month))!, // loaded for every body in this month
    minnaert: look.minnaert,
    lunar: look.lunar,
    haze: look.haze,
    flow: look.flow,
    ring: ringR && maps.ring ? { inner: ringR[0], outer: ringR[1], map: maps.ring } : undefined,
  });
  const surface = new THREE.Mesh(sphere("overview"), material);
  bindSpace(surface, material);
  spin.add(surface);

  let clouds: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> | null = null;
  if (look.earth) {
    material.uniforms.uNight.value = maps.night;
    material.uniforms.uClouds.value = maps.clouds;
    const cm = cloudMaterial(maps.clouds);
    clouds = new THREE.Mesh(new THREE.SphereGeometry(def.radius * 1.006, ...SEGMENTS.overview), cm);
    bindSpace(clouds, cm);
    spin.add(clouds); // turns with the ground, plus a slow drift (setTime): a snapshot, set moving
  }
  let glowScale = 1.03;
  let frame: ((camera: THREE.Camera) => void) | undefined;
  if (look.shading === "sun") {
    const CORONA = 4; // the quad's half-width, in Sun radii
    const cm = coronaMaterial(CORONA);
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(2 * CORONA * def.radius, 2 * CORONA * def.radius), cm);
    const pole = poleToScene(look.pole);
    const cam = new THREE.Vector3(), sun = new THREE.Vector3(), scale = new THREE.Vector3(), p = new THREE.Vector3();
    const facing = new THREE.Quaternion();
    const { smoothstep, lerp } = THREE.MathUtils;
    // Everything that depends on the camera's distance is set once a frame before anything draws
    // (Frame, below), even while the Sun is off screen: the bloom and the labels use it everywhere.
    frame = (camera) => {
      camera.getWorldPosition(cam);
      surface.getWorldPosition(sun);
      const d = cam.distanceTo(sun) / (surface.getWorldScale(scale).x * def.radius); // in Sun radii
      const far = smoothstep(d, 1.5, 10);
      // Exposure: a camera stops down close to the Sun, so the surface keeps its contrast instead of
      // clipping to white, and the bloom eases off; from about 10 radii out both are at full strength.
      material.uniforms.uSun.value = lerp(1.3, 2.4, far);
      exposure.bloom = lerp(0.3, 0.85, far);
      // From d radii away the visible edge lies past 1 in the plane through the centre.
      const limb = d > 1.01 ? d / Math.sqrt(d * d - 1) : 7;
      // Close up, the corona hugs the limb and dims (a stopped-down camera barely records it), so the
      // sky stays dark behind the readouts.
      const fall = lerp(8, 3.4, smoothstep(d, 4, 16));
      const gain = lerp(0.35, 1, smoothstep(d, 2, 8));
      cm.uniforms.uLimb.value = limb;
      cm.uniforms.uFall.value = fall;
      cm.uniforms.uGain.value = gain;
      glowScale = coronaReach(fall, limb, gain);
    };
    corona.onBeforeRender = (_r, _s, camera) => {
      // Square to the line of sight, so the visible edge is a circle in the quad's plane.
      corona.lookAt(camera.getWorldPosition(cam));
      corona.updateMatrixWorld();
      // The pole in the quad's own axes; the group never rotates, so the quad's turn is its world turn.
      p.copy(pole).applyQuaternion(corona.getWorldQuaternion(facing).invert());
      cm.uniforms.uPole.value.set(p.x, p.y);
    };
    group.add(corona);
  }
  if (look.atmo) {
    const am = atmosphereMaterial(look.atmo.color, look.atmo.strength);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(def.radius * look.atmo.scale, 128, 64), am);
    bindSpace(shell, am);
    tilt.add(shell);
  }
  if (ringR && maps.ring) {
    const rm = ringMaterial(maps.ring, def.radius);
    const ring = new THREE.Mesh(ringGeometry(ringR[0], ringR[1]), rm);
    bindSpace(ring, rm);
    tilt.add(ring);
  }

  // Detail: which tier of each map is showing, and swaps between tiers.
  let level: DetailLevel = "overview";
  let token = 0;
  const first = colorKey(def.id, month);
  let shown: Record<string, Slot> = { color: { key: first, size: pickTier(first, OVERVIEW) } };
  let texWidth = shown.color.size;

  function wanted(): Record<string, Slot> {
    const tier = (key: string, high: number) => ({ key, size: pickTier(key, level === "high" ? high : OVERVIEW) });
    const slots: Record<string, Slot> = { color: tier(colorKey(def.id, month), maxTier) };
    if (look.earth) {
      slots.night = tier("Earth/night", maxTier);
      slots.clouds = tier("Earth/clouds", maxTier);
    }
    if (level === "high") {
      if (look.normal && hasMap(`${def.id}/normal`)) slots.normal = tier(`${def.id}/normal`, maxTier);
      if (look.earth && hasMap("Earth/ocean")) slots.ocean = tier("Earth/ocean", maxTier);
    }
    return slots;
  }

  async function refresh() {
    const my = ++token;
    const want = wanted();
    // A tier that fails to load falls back to the overview tier; a failed normal or ocean map drops out.
    const load = async (name: string, s: Slot) => {
      const t = await loadMap(s.key, s.size);
      if (!isMissing(t) || s.size <= OVERVIEW) return t;
      if (name === "normal" || name === "ocean") { delete want[name]; return undefined; }
      want[name] = { key: s.key, size: pickTier(s.key, OVERVIEW) };
      return loadMap(s.key, want[name].size);
    };
    const entries = Object.entries(want);
    const textures = await Promise.all(entries.map(([name, s]) => load(name, s)));
    if (my !== token) {
      // A newer request won. Free what this one loaded unless it's showing or still wanted.
      const latest = wanted();
      const keep = (s: Slot) => [...Object.values(shown), ...Object.values(latest)].some((o) => o.key === s.key && o.size === s.size);
      for (const s of Object.values(want)) if (!keep(s)) releaseMap(s.key, s.size);
      return;
    }
    const t = Object.fromEntries(entries.map(([name], i) => [name, textures[i]]));
    material.uniforms.uMap.value = t.color;
    if (look.earth) {
      material.uniforms.uNight.value = t.night;
      material.uniforms.uClouds.value = t.clouds;
      clouds!.material.uniforms.uMap.value = t.clouds;
      material.uniforms.uOcean.value = t.ocean ?? null;
      material.uniforms.uHasOcean.value = t.ocean ? 1 : 0;
    }
    setNormalMap(material, t.normal ?? null, look.normal ?? 1);
    surface.geometry = sphere(level);
    if (clouds) {
      clouds.geometry.dispose();
      clouds.geometry = new THREE.SphereGeometry(def.radius * 1.006, ...SEGMENTS[level]);
    }
    for (const [name, s] of Object.entries(shown)) {
      const now = want[name];
      if (!now || now.key !== s.key || now.size !== s.size) releaseMap(s.key, s.size);
    }
    shown = want;
    texWidth = want.color.size;
  }

  let monthTimer = 0;
  return {
    group,
    radius: def.radius,
    hasRing: !!look.ring,
    pole: poleToScene(look.pole),
    get texWidth() { return texWidth; },
    get glowScale() { return glowScale; },
    frame,
    setLevel(next: DetailLevel) {
      if (next === level) return;
      level = next;
      void refresh();
    },
    setTime(date: Date) {
      // Earth: sidereal time puts the real hemisphere in daylight (the map's prime
      // meridian sits on local +X). Others: true rate, arbitrary phase.
      if (def.id === "Earth") {
        spin.rotation.y = siderealHours(date) * 15 * DEG;
        // Blue Marble for the month shown; wait for the ruler to settle before loading.
        const m = date.getUTCMonth();
        if (m !== month) {
          month = m;
          clearTimeout(monthTimer);
          monthTimer = window.setTimeout(() => void refresh(), 250);
        }
      } else if (!motion.reduced) {
        spin.rotation.y = (date.getTime() / 3.6e6 / look.rot) * Math.PI * 2;
      }
      if (clouds) {
        const drift = cloudDrift();
        clouds.rotation.y = drift;
        material.uniforms.uCloudShift.value = drift / (2 * Math.PI);
      }
    },
  };
}

function Body({ def, maps }: { def: BodyDef; maps: Overview }) {
  const handle = useMemo(() => buildBody(def, maps), [def, maps]);
  useEffect(() => {
    registry.bodies[def.id] = handle;
    return () => { delete registry.bodies[def.id]; };
  }, [def.id, handle]);
  return <primitive object={handle.group} />;
}

/** High detail for the selected body and the one before it; overview maps for the rest. */
export function DetailDirector({ selected }: { selected: BodyId }) {
  const recent = useMemo(() => [] as BodyId[], []);
  useEffect(() => {
    const i = recent.indexOf(selected);
    if (i >= 0) recent.splice(i, 1);
    recent.unshift(selected);
    recent.length = Math.min(recent.length, 2);
    for (const b of BODIES) registry.bodies[b.id]?.setLevel(recent.includes(b.id) ? "high" : "overview");
  }, [selected, recent]);
  return null;
}
