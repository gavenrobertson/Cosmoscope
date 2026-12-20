import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { tokenNumber } from "../lib/oklch";
import { getState } from "../state/store";
import { LOOKS } from "./looks";
import { motion } from "./motion";
import { registry } from "./registry";
import { sharpDistance } from "./textures";

const PHASE = 50 * THREE.MathUtils.DEG2RAD;

/**
 * Where the camera arrives: 50° off the Sun direction (a lit disk with the terminator in
 * view, where relief shows), on the side the camera came from. Ringed bodies: always on
 * the sunlit face of the rings, at least 17° above their plane.
 */
function arrival(bodyPos: THREE.Vector3, from: THREE.Vector3, ringPole: THREE.Vector3 | null) {
  const sun = bodyPos.clone().negate().normalize();
  const side = from.clone().addScaledVector(sun, -from.dot(sun));
  if (side.lengthSq() < 1e-6) side.set(0, 1, 0).addScaledVector(sun, -sun.y);
  side.normalize();
  if (side.y < 0) side.y *= 0.3; // prefer arriving from above the ecliptic
  const dir = sun.multiplyScalar(Math.cos(PHASE)).add(side.normalize().multiplyScalar(Math.sin(PHASE))).normalize();
  if (ringPole) {
    const lit = Math.sign(bodyPos.clone().negate().dot(ringPole)) || 1;
    const above = dir.dot(ringPole) * lit;
    if (above < 0.3) dir.addScaledVector(ringPole, lit * (0.3 - above)).normalize();
  }
  return dir;
}

interface Flight { t0: number; dur: number; fromT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3; follow: boolean; toT: THREE.Vector3; fromY: number; toY: number }

/**
 * Horizontal scene shift, as a fraction of the canvas width: the `--scene-shift-x` token, but at
 * least enough to center the scene in the space left of the rail where the rail is beside it
 * (768 px and up). The rail has a fixed width, so a fixed fraction under-shifts narrow screens.
 */
function shiftX(width: number) {
  const token = tokenNumber("--scene-shift-x");
  if (width < 768 || !width) return token;
  return Math.max(token, (tokenNumber("--rail-w") + tokenNumber("--inset")) / (2 * width));
}

/**
 * The band a followed body is framed in: above the clock, and below the masthead from 768 px up
 * (the rail is beside the scene there) or below the rail on phones (it's a block under the masthead).
 * Its centre as a vertical view shift (a fraction of the canvas height, like `--scene-shift-y`) and
 * its height in pixels. The token, and the whole height, if the band can't be measured or is too short.
 */
function band(width: number, height: number) {
  const token = { shift: tokenNumber("--scene-shift-y"), height };
  const phone = width < 768;
  const host = registry.canvasHost, clock = document.querySelector(".clock");
  const top = document.querySelector(phone ? ".rail" : ".masthead");
  if (!host || !top || !clock || !height) return token;
  // On phones the rail's band and the clock's panel reach --space-3 past their boxes (live.css).
  const pad = phone ? tokenNumber("--space-3") : 0;
  const h = host.getBoundingClientRect();
  const y0 = top.getBoundingClientRect().bottom + pad - h.top, y1 = clock.getBoundingClientRect().top - pad - h.top;
  if (y1 - y0 < 120) return token;
  return { shift: 0.5 - (y0 + y1) / 2 / height, height: y1 - y0 };
}

/** Home framing, flights to the selected body, following it through time, and the view offset. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const flyDist = useRef(Infinity);
  const lastSun = useRef<THREE.Vector3 | null>(null);
  const turn = useMemo(() => new THREE.Quaternion(), []);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const flight = useRef<Flight | null>(null);
  const following = useRef(false);
  const lastFlight = useRef(-1);

  const shiftY = useRef(0);

  useEffect(() => { registry.camera = camera; }, [camera]);

  // Shift the scene's center into the space the overlays leave free: the overview by the tokens, a
  // followed body into the band above the clock (it eases there during the flight).
  const offset = (sy: number) => {
    shiftY.current = sy;
    const sx = shiftX(size.width);
    if (sx || sy) camera.setViewOffset(size.width, size.height, sx * size.width, sy * size.height, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  const restY = (follow: boolean) => (follow ? band(size.width, size.height).shift : tokenNumber("--scene-shift-y"));
  useEffect(() => {
    const f = flight.current;
    const y = restY(f?.follow ?? following.current);
    if (!f) { offset(y); return; }
    // Mid-flight: aim the rest of the ease at the new size's resting shift, from where it is now
    // (fromY chosen so the next frame's lerp continues without a jump).
    const e = 1 - Math.pow(1 - Math.min(1, (performance.now() - f.t0) / f.dur), 3);
    f.toY = y;
    f.fromY = e < 1 ? (shiftY.current - e * y) / (1 - e) : y;
    offset(e < 1 ? shiftY.current : y);
  }, [camera, size.width, size.height]);

  function start(toT: THREE.Vector3, away: THREE.Vector3, follow: boolean, instant: boolean) {
    if (!controls) return;
    following.current = follow;
    lastSun.current = null;
    const toP = toT.clone().add(away);
    const toY = restY(follow);
    if (instant || motion.reduced) {
      controls.target.copy(toT);
      camera.position.copy(toP);
      offset(toY);
      flight.current = null;
      return;
    }
    flight.current = { t0: performance.now(), dur: tokenNumber("--dur-flight", 1400), fromT: controls.target.clone(), fromP: camera.position.clone(), toP, toT, follow, fromY: shiftY.current, toY };
  }

  function home(instant: boolean) {
    const R = tokenNumber("--scene-frame", 25);
    const dist = (R / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(camera.aspect, 1.25))) * 1.05;
    start(new THREE.Vector3(), new THREE.Vector3(0.35, 0.82, 0.95).normalize().multiplyScalar(dist), false, instant);
  }

  useFrame(() => {
    if (!controls) return;
    const s = getState();
    const sel = registry.bodies[s.selected];
    // Wait until the body is on its orbit: the arrival direction depends on where the Sun is from it.
    const placed = sel && (s.selected === "Sun" || sel.group.position.lengthSq() > 0);
    // OrbitControls aimed the camera earlier this frame; anything below that moves it re-aims at the end.
    let moved = false;
    if (s.flight.id !== lastFlight.current && placed) {
      moved = true;
      const first = lastFlight.current === -1;
      lastFlight.current = s.flight.id;
      // First load goes home, unless a ?body= link asked for a body (instant flight). Flight 0 is the
      // page's own opening view: a body picked before the scene was ready is a later flight, so it's flown to.
      if (s.selected === "Sun" || s.flight.id === 0) home(first || s.flight.instant);
      else {
        const dir = arrival(sel.group.position, camera.position.clone().sub(controls.target).normalize(), sel.hasRing ? sel.pole : null);
        // Portrait screens need more distance to fit the body across the width.
        // Fit the disk to the width the rail leaves free, so it never sits under the rail.
        const free = 1 - 2 * shiftX(size.width);
        const fit = Math.min(1, camera.aspect * 1.6 * free);
        // The body's widest extent (a ringed body's rings) also stays within 80% of that free width.
        const extent = sel.radius * (LOOKS[s.selected].ring?.[1] ?? 1);
        const across = extent / (0.8 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * free);
        // ...and within 80% of the band's height, so it never sits under the clock or the masthead.
        const tall = extent / (0.8 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (band(size.width, size.height).height / size.height));
        const dist = Math.max((sel.radius * (sel.hasRing ? 7 : 5) + 0.5) / fit, across, tall);
        flyDist.current = dist;
        start(sel.group.position.clone(), dir.multiplyScalar(dist), true, s.flight.instant);
      }
    }
    // Closest zoom: where the loaded map still gives a texel per pixel (never inside the air, never past the fly-in distance).
    if (following.current && sel) {
      const sharp = sharpDistance(sel.texWidth, size.height * gl.getPixelRatio(), camera.fov) * sel.radius;
      controls.minDistance = Math.max(sel.radius * 1.15, Math.min(sharp, flyDist.current));
    } else {
      // The overview orbits the Sun: no closer than 1.5 radii, where its close-up exposure is set.
      const sun = registry.bodies.Sun;
      controls.minDistance = sun ? sun.radius * 1.5 : 1.2;
    }

    const f = flight.current;
    if (f) {
      moved = true;
      const k = Math.min(1, (performance.now() - f.t0) / f.dur);
      const e = 1 - Math.pow(1 - k, 3);
      controls.target.lerpVectors(f.fromT, f.follow && sel ? sel.group.position : f.toT, e);
      camera.position.lerpVectors(f.fromP, f.toP, e);
      if (f.fromY !== f.toY) offset(THREE.MathUtils.lerp(f.fromY, f.toY, e));
      if (k >= 1) flight.current = null;
    } else if (following.current && sel) {
      moved = true;
      // Keep the selected body centered while time moves.
      const delta = sel.group.position.clone().sub(controls.target);
      controls.target.add(delta);
      camera.position.add(delta);
      // ...and keep the view's angle to the Sun, so scrubbing the ruler shows seasons and
      // spin under the same light instead of swinging to the night side.
      const sunNow = sel.group.position.clone().negate().normalize();
      if (lastSun.current && lastSun.current.distanceToSquared(sunNow) > 1e-12) {
        turn.setFromUnitVectors(lastSun.current, sunNow);
        camera.position.sub(controls.target).applyQuaternion(turn).add(controls.target);
      }
      lastSun.current = sunNow;
    }
    if (moved) camera.lookAt(controls.target);
  }, -1);
  return null;
}
