import { use, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import * as A from "astronomy-engine";
import { BODIES, isCraft, siderealHours, type BodyDef, type BodyId, type TargetId } from "../lib/astro";
import { DAY } from "../lib/day";
import { displayTime, useStore } from "../state/store";
import { LOOKS, DEG, eqToScene, poleToScene, ringGeometry, colorKey } from "./looks";
import { planetMaterial, cloudMaterial, ringMaterial, atmosphereMaterial, coronaMaterial, coronaReach, bindSpace, setNormalMap } from "./shaders";
import { cloudDrift, motion } from "./motion";
import { fileGot, fileIn, inbound } from "../state/arrival";
import { exposure, reveal, sceneReady } from "./exposure";
import { initTextures, loadMap, loadPng, releaseMap, pickTier, hasMap, isMissing, maxTier, sharpDistance, OVERVIEW } from "./textures";
import { registry, type DetailLevel } from "./registry";
import { sky } from "./Sky";

// Phone budget (DESIGN.md): 64×32 spheres except the body the camera follows. Its air shell gets
// half the surface's segments: the glow is soft, and only the limb's outline shows the facets.
const SEGMENTS = { overview: [64, 32], high: [256, 128] } as const;
const SHELL_SEGMENTS = { overview: [64, 32], high: [128, 64] } as const;

// Overview maps for every body, loaded before the scene shows (the reveal never shows a blank planet).
// A map that fails to load comes back as the gray stand-in, so this never rejects.
type Overview = { month: number; color: Map<string, THREE.Texture>; night: THREE.Texture; clouds: THREE.Texture; ring?: THREE.Texture };
let overview: { gl: THREE.WebGLRenderer; maps: Promise<Overview> } | null = null;
function loadOverview(gl: THREE.WebGLRenderer) {
  if (overview?.gl === gl) return overview.maps;
  const maps = initTextures(gl).then(async () => {
    const month = displayTime().getUTCMonth();
    const keys = BODIES.map((b) => colorKey(b.id, month));
    const counted = <T,>(k: string, map: Promise<T>) => map.finally(() => fileIn(k)); // the loading screen counts these
    const tier = (k: string) => counted(k, loadMap(k, pickTier(k, OVERVIEW), (bytes) => fileGot(k, bytes)));
    const [colors, night, clouds, ring] = await Promise.all([
      Promise.all(keys.map(tier)),
      tier("Earth/night"),
      tier("Earth/clouds"),
      counted("Saturn/ring", loadPng("/textures/Saturn/ring.png")),
    ]);
    return { month, color: new Map(keys.map((k, i) => [k, colors[i]])), night, clouds, ring };
  });
  overview = { gl, maps };
  return maps;
}

// The drawing buffer's height in pixels, for the frame work of this frame (the Sun's detail).
let bufferHeight = 1;

/** Every body. Suspends until the overview maps are in. */
export function Bodies() {
  const gl = useThree((s) => s.gl);
  const maps = use(loadOverview(gl));
  // After the camera rig (-1), before the composer renders (1).
  const frames = useRef(0);
  useFrame(({ camera, gl, size }) => {
    bufferHeight = gl.domElement.height;
    // The maps are in: the way in starts once the stars are too, on the second frame or later, once the
    // first has compiled every shader (a long stall that would otherwise eat the start of it).
    if (frames.current < 2) frames.current++;
    if (frames.current === 2 && sky.settled) { frames.current++; sceneReady(); }
    // The planets and orbits fade in with the planet labels' layer (scene.css: half a reveal after
    // the canvas starts, over --dur-reveal): its opacity is their brightness, so CSS keeps one clock
    // even when a frame stalls. 1 under reduced motion (no animation) or with no layer.
    if (reveal.k.value < 1) {
      const layer = document.querySelector(".labels");
      const k = layer ? parseFloat(getComputedStyle(layer).opacity) : 1;
      // On the flight in they come up well before their labels.
      reveal.k.value = Math.max(reveal.k.value, k, inbound.k < 1 ? THREE.MathUtils.smoothstep(inbound.k, 0.2, 0.55) : 0);
    }
    for (const h of Object.values(registry.bodies)) h?.frame(camera, size.height);
  }, 0);
  return BODIES.map((b) => <Body key={b.id} def={b} maps={maps} />);
}

interface Slot { key: string; size: number }

const axisX = new THREE.Vector3(), axisY = new THREE.Vector3(), axisZ = new THREE.Vector3(), axisM = new THREE.Matrix4();
/** Turns a group so its +Y lies along pole and its +X along origin (J2000 equatorial vectors at right angles). */
function orient(group: THREE.Group, pole: A.Vector, origin: A.Vector) {
  axisY.copy(eqToScene([pole.x, pole.y, pole.z])).normalize();
  axisX.copy(eqToScene([origin.x, origin.y, origin.z])).normalize();
  axisZ.crossVectors(axisX, axisY);
  group.quaternion.setFromRotationMatrix(axisM.makeBasis(axisX, axisY, axisZ));
}

/** Scales what a planet's material draws by the reveal (exposure.ts), so the planets fade in after the Sun. */
function fadeIn(m: THREE.ShaderMaterial) {
  m.uniforms.uReveal = reveal.k;
  // The shaders (shaders.ts) end with main's closing brace.
  m.fragmentShader = "uniform float uReveal;\n" + m.fragmentShader.replace(/}\s*$/, "  gl_FragColor *= uReveal;\n}");
  return m;
}

/**
 * From far off a body is drawn larger, so in the overview each planet is a globe and not a speck: under 16 px,
 * its radius on screen is 4 times the square root of its true one, like the distances. The order stays (the Sun
 * largest, Mercury smallest), small windows get smaller globes, and it lets go smoothly as the camera
 * closes in: from 16 px up a body is drawn true. Near a conjunction, neighbouring inner planets can overlap.
 */
export const enlarge = (px: number) => Math.max(1, 4 / Math.sqrt(px));

function buildBody(def: BodyDef, maps: Overview) {
  const look = LOOKS[def.id];
  const group = new THREE.Group();   // placed on the orbit
  const tilt = new THREE.Group();    // axis along the pole; setTime sets where its +X points
  tilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), poleToScene(look.pole));
  const spin = new THREE.Group();    // rotation about the pole: the map's prime meridian sits on local +X
  group.add(tilt);
  tilt.add(spin);

  // Starts on the month the overview loaded; setTime catches up if the clock is elsewhere now.
  let month = maps.month;
  type Part = "surface" | "clouds" | "shell";
  const geometries = new Map<string, THREE.SphereGeometry>();
  const sphere = (part: Part, level: DetailLevel) => {
    let g = geometries.get(`${part}-${level}`);
    if (!g) {
      const r = def.radius * (part === "clouds" ? 1.006 : part === "shell" ? look.atmo!.scale : 1);
      g = new THREE.SphereGeometry(r, ...(part === "shell" ? SHELL_SEGMENTS : SEGMENTS)[level]);
      // Flattened in the geometry, not by scaling the mesh: the shaders work in the mesh's own space.
      if (part === "surface" && look.flat) g.scale(1, 1 - look.flat, 1);
      geometries.set(`${part}-${level}`, g);
    }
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
    flat: look.flat,
    ring: ringR && maps.ring ? { inner: ringR[0], outer: ringR[1], map: maps.ring } : undefined,
  });
  // The Sun shows first; the planets (each of their layers) fade in after it.
  const later = (m: THREE.ShaderMaterial) => (look.shading === "sun" ? m : fadeIn(m));
  later(material);
  const surface = new THREE.Mesh(sphere("surface", "overview"), material);
  bindSpace(surface, material);
  spin.add(surface);

  let clouds: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> | null = null;
  if (look.earth) {
    material.uniforms.uNight.value = maps.night;
    material.uniforms.uClouds.value = maps.clouds;
    const cm = later(cloudMaterial(maps.clouds));
    clouds = new THREE.Mesh(sphere("clouds", "overview"), cm);
    bindSpace(clouds, cm);
    spin.add(clouds); // turns with the ground, plus a slow drift (setTime): a snapshot, set moving
  }
  let glowScale = 1.03;
  let glow: ((camera: THREE.Camera) => void) | undefined;
  if (look.shading === "sun") {
    const CORONA = 4; // the quad's half-width, in Sun radii
    const cm = coronaMaterial(CORONA);
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(2 * CORONA * def.radius, 2 * CORONA * def.radius), cm);
    const pole = poleToScene(look.pole);
    const cam = new THREE.Vector3(), sun = new THREE.Vector3(), scale = new THREE.Vector3(), p = new THREE.Vector3();
    const corner = new THREE.Vector3(), toSun = new THREE.Vector3(), off = new THREE.Vector3();
    const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
    const facing = new THREE.Quaternion();
    const view = new THREE.Frustum(), viewM = new THREE.Matrix4(), disk = new THREE.Sphere();
    const { smoothstep, lerp } = THREE.MathUtils;
    // Everything that depends on the camera's distance is set once a frame before anything draws
    // (frame, below), even while the Sun is off screen: the bloom and the labels use it everywhere.
    glow = (camera) => {
      camera.getWorldPosition(cam);
      surface.getWorldPosition(sun);
      const R = surface.getWorldScale(scale).x * def.radius;
      const d = cam.distanceTo(sun) / R; // in Sun radii
      // The Sun is never flown to (the overview orbits it), so its detail goes by distance, not by
      // DetailDirector: the fine sphere (and its largest map, which LOOKS caps at the overview's 1k)
      // comes in once the overview map would show its texels (sharpDistance) and the Sun is in view,
      // and goes once the camera is a little farther out (not when it turns away), so neither edge
      // makes the sphere swap over and over.
      const sharp = sharpDistance(pickTier(first, OVERVIEW), bufferHeight, (camera as THREE.PerspectiveCamera).fov);
      let near = d < sharp * 1.25;
      if (near && level !== "high") {
        view.setFromProjectionMatrix(viewM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        near = d < sharp && view.intersectsSphere(disk.set(sun, R));
      }
      setLevel(near ? "high" : "overview");
      setMesh(near ? "high" : "overview");
      // Close values at the zoom limit (CameraRig: the disk fits the free band), full strength from
      // 10 radii out, or twice the limit where the band is small and the limit far.
      const far = smoothstep(d, exposure.sunNear, Math.max(10, 2 * exposure.sunNear));
      // Does the disk cover the whole frame? Each corner's line of sight must pass within R of the
      // centre (a little inside it to switch on, so the pixel ratio doesn't flicker at the edge).
      if (d < 8) {
        const reach = (exposure.sunFills ? 1 : 0.97) * R;
        toSun.subVectors(sun, cam);
        let fills = true;
        for (const [x, y] of CORNERS) {
          corner.set(x, y, 0.5).unproject(camera).sub(cam).normalize();
          if (corner.dot(toSun) <= 0 || off.crossVectors(corner, toSun).length() > reach) { fills = false; break; }
        }
        exposure.sunFills = fills;
      } else exposure.sunFills = false;
      // Exposure: a camera stops down close to the Sun, so the surface keeps its contrast instead of
      // clipping to white, and the bloom eases off; from about 10 radii out both are at full strength.
      // Far out, the middle of the disk sits well above the bloom threshold (0.92), not on it, so the
      // halo stays the same size as the Sun turns; the strength is low to keep that halo soft.
      material.uniforms.uSun.value = lerp(1.3, 3.1, far);
      exposure.bloom = lerp(0.05, 0.12, far);
      // From d radii away the visible edge lies past 1 in the plane through the centre.
      const limb = d > 1.01 ? d / Math.sqrt(d * d - 1) : 7;
      // Close up, the corona hugs the limb and dims (a stopped-down camera barely records it), so the
      // sky stays dark behind the readouts.
      const fall = lerp(8, 3.4, smoothstep(d, 4, 16));
      const gain = lerp(0.35, 1, smoothstep(d, 2, 8));
      // The glow ramps up over 0.06 radii from uLimb (shaders.ts): start it just under the disk, which
      // hides it, so no dark seam shows between the limb and the corona once the edge is in view.
      cm.uniforms.uLimb.value = limb - 0.05;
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
  let shell: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> | null = null;
  if (look.atmo) {
    const am = later(atmosphereMaterial(look.atmo.color, look.atmo.strength));
    shell = new THREE.Mesh(sphere("shell", "overview"), am);
    bindSpace(shell, am);
    tilt.add(shell);
  }
  if (ringR && maps.ring) {
    const rm = later(ringMaterial(maps.ring, def.radius, look.flat));
    const ring = new THREE.Mesh(ringGeometry(ringR[0], ringR[1]), rm);
    bindSpace(ring, rm);
    tilt.add(ring);
  }

  // Detail: which tier of each map is showing, and swaps between tiers. Each request holds the
  // maps it loaded (loadMap) until they're replaced or it's overtaken.
  let level: DetailLevel = "overview";
  let mesh: DetailLevel = "overview";
  let token = 0;
  const first = colorKey(def.id, maps.month);
  let shown: (THREE.Texture | undefined)[] = []; // what the request on show holds
  let texWidth = pickTier(first, OVERVIEW);

  function setLevel(next: DetailLevel) {
    if (next === level) return;
    level = next;
    void refresh();
  }

  function setMesh(next: DetailLevel) {
    if (next === mesh) return;
    const was = mesh;
    mesh = next;
    surface.geometry = sphere("surface", mesh);
    if (clouds) clouds.geometry = sphere("clouds", mesh);
    if (shell) shell.geometry = sphere("shell", mesh);
    // A fine sphere is quick to rebuild; its GPU buffers aren't worth keeping for a body left behind.
    if (was === "high") for (const part of ["surface", "clouds", "shell"]) {
      geometries.get(`${part}-high`)?.dispose();
      geometries.delete(`${part}-high`);
    }
  }

  function apply(t: Record<string, THREE.Texture | undefined>) {
    material.uniforms.uMap.value = t.color;
    if (look.earth) {
      material.uniforms.uNight.value = t.night;
      material.uniforms.uClouds.value = t.clouds;
      clouds!.material.uniforms.uMap.value = t.clouds;
      material.uniforms.uOcean.value = t.ocean ?? null;
      material.uniforms.uHasOcean.value = t.ocean ? 1 : 0;
    }
    setNormalMap(material, t.normal ?? null, look.normal ?? 1);
  }

  function wanted(): Record<string, Slot> {
    const tier = (key: string, high: number) => ({ key, size: pickTier(key, level === "high" ? high : OVERVIEW) });
    // A body's color map tops out at its LOOKS cap (the Sun's: its larger maps add nothing, below).
    const slots: Record<string, Slot> = { color: tier(colorKey(def.id, month), Math.min(maxTier, look.maxMap ?? maxTier)) };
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
    // A newer request won: let go of what this one loaded. Each request holds its own, so this
    // never frees a map the newer one or the maps on show still use.
    if (my !== token) {
      for (const t of textures) releaseMap(t);
      return;
    }
    apply(Object.fromEntries(entries.map(([name], i) => [name, textures[i]])));
    for (const t of shown) releaseMap(t);
    shown = textures;
    texWidth = want.color.size; // the tier that loaded (a failed one fell back)
  }

  let monthTimer = 0;
  let axisAt = -Infinity; // when the tilt was last pointed; the axes drift far too slowly to need it more than daily
  const north = new A.Vector(0, 0, 1, new A.AstroTime(0)), equinox = new A.Vector(1, 0, 0, new A.AstroTime(0));
  return {
    group,
    radius: def.radius,
    get drawn() { return def.radius * group.scale.x; },
    hasRing: !!look.ring,
    pole: poleToScene(look.pole),
    get texWidth() { return texWidth; },
    get glowScale() { return glowScale; },
    frame(camera: THREE.Camera, height: number) {
      const cam = camera as THREE.PerspectiveCamera;
      const px = (def.radius / cam.position.distanceTo(group.position) / Math.tan((cam.fov / 2) * DEG)) * (height / 2);
      group.scale.setScalar(enlarge(px));
      group.updateMatrixWorld();
      glow?.(camera);
    },
    /** Map tiers: high for the body the camera follows and the one before it. */
    setLevel,
    /** Sphere segments: high only for the body the camera follows (DESIGN.md Phone budget). */
    setMesh,
    /**
     * Frees the GPU side and goes back to the overview maps, which stay loaded: the handle still
     * works if it's mounted again (React's StrictMode does that in development).
     */
    dispose() {
      ++token; // a request still loading lets go of its tiers when it lands
      clearTimeout(monthTimer);
      apply({ color: maps.color.get(first), night: maps.night, clouds: maps.clouds });
      for (const t of shown) releaseMap(t);
      shown = [];
      texWidth = pickTier(first, OVERVIEW);
      month = maps.month;
      level = "overview";
      setMesh("overview");
      for (const g of geometries.values()) g.dispose();
      group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
    },
    setTime(date: Date) {
      // Where the ground faces is position, not motion, so it follows the clock under reduced
      // motion too. Only Venus's cloud deck has no true phase.
      const daily = Math.abs(date.getTime() - axisAt) > DAY;
      if (daily) axisAt = date.getTime();
      if (def.id === "Earth") {
        // The true equator and equinox of date, turned by apparent sidereal time: the real
        // hemisphere is in daylight.
        if (daily) {
          const r = A.Rotation_EQD_EQJ(date);
          orient(tilt, A.RotateVector(r, north), A.RotateVector(r, equinox));
        }
        spin.rotation.y = siderealHours(date) * 15 * DEG;
        // Blue Marble for the month shown; wait for the ruler to settle before loading. Close up
        // each month is an 8k map, so wait until the clock has rested for a second, not every
        // pause in a drag (the last month's map shows meanwhile).
        const m = date.getUTCMonth();
        if (m !== month) {
          month = m;
          clearTimeout(monthTimer);
          monthTimer = window.setTimeout(() => void refresh(), level === "high" ? 1000 : 250);
        }
      } else if (def.id === "Venus") {
        // The map is the cloud deck: true rate, arbitrary phase; it stops under reduced motion, like Earth's clouds.
        if (!motion.reduced) spin.rotation.y = (date.getTime() / 3.6e6 / look.rot) * Math.PI * 2;
      } else {
        // The IAU prime meridian (W), counted from where the body's equator crosses Earth's J2000
        // equator going north. Jupiter's and Saturn's are System III: their maps' storms aren't placed.
        const axis = A.RotationAxis(def.id as A.Body, date);
        if (daily) {
          const n = axis.north, node = Math.hypot(n.x, n.y);
          orient(tilt, n, new A.Vector(-n.y / node, n.x / node, 0, axis.north.t));
        }
        spin.rotation.y = (axis.spin % 360) * DEG;
      }
      if (clouds) {
        const drift = cloudDrift();
        clouds.rotation.y = drift;
        material.uniforms.uCloudShift.value = drift / (2 * Math.PI);
      }
    },
  };
}

type BuiltBody = ReturnType<typeof buildBody>;
const built: Partial<Record<BodyId, BuiltBody>> = {};

function Body({ def, maps }: { def: BodyDef; maps: Overview }) {
  const handle = useMemo(() => buildBody(def, maps), [def, maps]);
  useEffect(() => {
    registry.bodies[def.id] = built[def.id] = handle;
    return () => {
      delete registry.bodies[def.id];
      delete built[def.id];
      handle.dispose();
    };
  }, [def.id, handle]);
  return <primitive object={handle.group} />;
}

/**
 * High detail for the body the camera follows (its maps and spheres) and the one before it (its
 * maps only); overview detail for the rest. Flight 0 is the opening overview (CameraRig.tsx): the
 * default selection gets no detail until a flight goes to it. Picking the Sun is no flight (the
 * overview frames it): its detail goes by the camera's distance (buildBody), and the body before
 * it keeps its maps.
 */
export function DetailDirector({ selected }: { selected: TargetId }) {
  const flown = useStore((s) => s.flight.id > 0);
  const recent = useMemo(() => [] as BodyId[], []);
  useEffect(() => {
    if (flown && selected !== "Sun" && !isCraft(selected)) {
      const i = recent.indexOf(selected);
      if (i >= 0) recent.splice(i, 1);
      recent.unshift(selected);
      recent.length = Math.min(recent.length, 2);
    }
    for (const b of BODIES) {
      if (b.id === "Sun") continue;
      built[b.id]?.setLevel(recent.includes(b.id) ? "high" : "overview");
      built[b.id]?.setMesh(flown && b.id === selected ? "high" : "overview");
    }
  }, [selected, flown, recent]);
  return null;
}
