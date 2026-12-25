import { Component, Suspense, useLayoutEffect, useRef, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BODY_IDS, CRAFT_IDS, isCraft, type TargetId } from "../lib/astro";
import { selectBody, useStore } from "../state/store";
import { Bodies, DetailDirector } from "./Body";
import { Sky } from "./Sky";
import { Orbits } from "./Orbits";
import { Light } from "./Light";
import { SpacecraftPaths } from "./Spacecraft";
import { Clockwork } from "./Clockwork";
import { CameraRig } from "./CameraRig";
import { Effects } from "./Effects";
import { LabelUpdater } from "./LabelUpdater";
import { registry, spotOf } from "./registry";
import { arrival, holdScene, inbound, useArrival } from "../state/arrival";
import { exposure, reveal, sceneReady } from "./exposure";
import { useMotion } from "./motion";
import { stepForKey } from "./viewSteps";
import { useMedia, WIDE } from "../ui/Sheet";
import "./scene.css";

const tmp = new THREE.Vector3();

/** If the bodies, orbits or sky throw, keep the rest of the scene (labels, camera) running. */
class Contain extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error("Scene content failed", e); sceneReady(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** The full-bleed live solar system. Tap a body or a spacecraft (within 32 px) to fly to it. */
export function Scene() {
  const down = useRef<{ x: number; y: number } | null>(null);
  const selected = useStore((s) => s.selected);
  // Under reduced motion (the system's setting or the Motion switch) the scene only changes once a second,
  // on input or on a store change, so it renders on demand (Clockwork asks for those frames). Follows it live.
  const reduced = useMotion() !== "on";
  // On phones every sheet covers the whole view (between masthead and ruler): out of the tab order and the
  // accessibility tree then, as the rail and the View buttons are, so focus never lands on a view nobody can see.
  const wide = useMedia(WIDE);
  const sheet = useStore((s) => s.sheet !== null) && !wide;
  // ...and until the UI is in: the loading screen covers it, and the flight in can't be steered.
  const { phase } = useArrival();
  const covered = sheet || phase === "loading" || phase === "arriving";

  // Hold the way in until the bodies and stars are in (Bodies calls sceneReady), set before the first
  // paint so nothing starts early.
  useLayoutEffect(() => {
    reveal.k.value = 0;
    return holdScene();
  }, []);

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const start = down.current;
    down.current = null;
    const cam = registry.camera, host = registry.canvasHost;
    if (!start || !cam || !host || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    const r = host.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null as TargetId | null, bestD = 32;
    for (const id of [...BODY_IDS, ...CRAFT_IDS]) {
      const spot = spotOf(id);
      if (!spot || (isCraft(id) && !registry.crafts[id].shown)) continue;
      tmp.copy(spot).project(cam);
      if (tmp.z > 1) continue;
      const d = Math.hypot((tmp.x * 0.5 + 0.5) * r.width - x, (-tmp.y * 0.5 + 0.5) * r.height - y);
      if (d < bestD) { best = id; bestD = d; }
    }
    if (best) selectBody(best);
  }

  // Keys only while the view has focus, and only these keys are taken (Tab never is).
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (stepForKey(e)) e.preventDefault();
  }

  // One tab stop, after the Fly to list (LiveSky renders it after the rail). "application": screen readers
  // pass the arrow keys through, which is what they're for here (docs/plans/scene-controls.md).
  return (
    <>
    <div
      className="scene"
      ref={(el) => { registry.canvasHost = el; }}
      // A tap during the flight in hurries it along (CameraRig); it doesn't also pick a planet.
      onPointerDown={(e) => (down.current = arrival().phase === "arriving" ? null : { x: e.clientX, y: e.clientY })}
      onPointerUp={onPointerUp}
      onKeyDown={onKeyDown}
      tabIndex={0}
      inert={covered}
      role="application"
      aria-roledescription="3D view"
      aria-label="Solar system at the time on the clock"
      aria-describedby="scene-keys"
    >
      <Canvas
        dpr={[1, 2]}
        frameloop={reduced ? "demand" : "always"}
        // The composer antialiases its own target, so the canvas needs none (that saves a multisampled
        // backbuffer). Keeping the drawing buffer is only for headless screenshots in dev.
        gl={{ antialias: false, preserveDrawingBuffer: import.meta.env.DEV }}
        camera={{ fov: 38, near: 0.05, far: 3000, position: [20, 50, 60] }}
        onCreated={({ gl, camera }) => {
          // Dev only: lets scripts read renderer stats and the camera.
          if (import.meta.env.DEV) Object.assign(window, { __gl: gl, __camera: camera, __registry: registry, __exposure: exposure, __reveal: reveal, __inbound: inbound });
        }}
      >
        <Contain>
          {/* The orbits wait with the bodies, so no line shows before its planet. */}
          <Suspense fallback={null}>
            <Sky />
            <Bodies />
            <Orbits />
            <SpacecraftPaths />
            <Light />
            <DetailDirector selected={selected} />
          </Suspense>
        </Contain>
        <OrbitControls makeDefault enableDamping minDistance={1.2} maxDistance={600} />
        <Clockwork />
        <CameraRig />
        <LabelUpdater />
        <Effects />
      </Canvas>
    </div>
    <p className="visually-hidden" id="scene-keys">Arrow keys turn the view. Plus and minus zoom. The Fly to list travels to a planet. The Layers sheet has the spacecraft and the light delay.</p>
    {/* Shown only while the view has keyboard focus: a ring round the free band, with the keys. */}
    <div className="scene-focus" aria-hidden="true">
      {/* The arrows in the body face: the mono face has no ← →, and its fallback drew them half size. */}
      <p className="scene-keys label-mono" data-obstacle><span className="scene-keys-arrows">← → ↑ ↓</span> Turn · + − Zoom</p>
    </div>
    </>
  );
}
