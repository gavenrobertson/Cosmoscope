import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { tokenNumber } from "../lib/oklch";
import { getState } from "../state/store";
import { registry } from "./registry";

interface Flight { t0: number; fromT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3; follow: boolean; toT: THREE.Vector3 }

/** Home framing, flights to the selected body, following it through time, and the view offset. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const flight = useRef<Flight | null>(null);
  const following = useRef(false);
  const lastFlight = useRef(-1);
  const reduceMotion = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => { registry.camera = camera; }, [camera]);

  // Shift the scene's center into the space the overlays leave free.
  useEffect(() => {
    const sx = tokenNumber("--scene-shift-x"), sy = tokenNumber("--scene-shift-y");
    if (sx || sy) camera.setViewOffset(size.width, size.height, sx * size.width, sy * size.height, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  function start(toT: THREE.Vector3, offset: THREE.Vector3, follow: boolean, instant: boolean) {
    if (!controls) return;
    following.current = follow;
    const toP = toT.clone().add(offset);
    if (instant || reduceMotion.current) {
      controls.target.copy(toT);
      camera.position.copy(toP);
      flight.current = null;
      return;
    }
    flight.current = { t0: performance.now(), fromT: controls.target.clone(), fromP: camera.position.clone(), toP, toT, follow };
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
    if (s.flight.id !== lastFlight.current && sel) {
      const first = lastFlight.current === -1;
      lastFlight.current = s.flight.id;
      // First load goes home, unless a ?body= link asked for a body (instant flight).
      if (s.selected === "Sun" || (first && !s.flight.instant)) home(first || s.flight.instant);
      else {
        const dir = camera.position.clone().sub(controls.target).normalize();
        dir.y = Math.max(dir.y, 0.35);
        dir.normalize();
        // Portrait screens need more distance to fit the body across the width.
        const fit = Math.min(1, camera.aspect * 1.6);
        const dist = (sel.radius * (sel.hasRing ? 7 : 5) + 0.5) / fit;
        start(sel.group.position.clone(), dir.multiplyScalar(dist), true, s.flight.instant);
      }
    }
    const f = flight.current;
    if (f) {
      const k = Math.min(1, (performance.now() - f.t0) / 1400);
      const e = 1 - Math.pow(1 - k, 3);
      controls.target.lerpVectors(f.fromT, f.follow && sel ? sel.group.position : f.toT, e);
      camera.position.lerpVectors(f.fromP, f.toP, e);
      if (k >= 1) flight.current = null;
    } else if (following.current && sel) {
      // Keep the selected body centered while time moves.
      const delta = sel.group.position.clone().sub(controls.target);
      controls.target.add(delta);
      camera.position.add(delta);
    }
  }, -1);
  return null;
}
