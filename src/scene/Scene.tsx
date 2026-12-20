import { Component, Suspense, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BODIES } from "../lib/astro";
import { selectBody, useStore } from "../state/store";
import { Bodies, DetailDirector } from "./Body";
import { Sky } from "./Sky";
import { Orbits } from "./Orbits";
import { Clockwork } from "./Clockwork";
import { CameraRig } from "./CameraRig";
import { Effects } from "./Effects";
import { LabelUpdater } from "./LabelUpdater";
import { registry } from "./registry";
import "./scene.css";

const tmp = new THREE.Vector3();

// Under reduced motion the scene only changes once a second, on input or on a store change, so it
// renders on demand (Clockwork asks for those frames). Follows the setting live.
const reduce = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const onReduce = (l: () => void) => {
  reduce?.addEventListener("change", l);
  return () => reduce?.removeEventListener("change", l);
};

/** If the bodies or the sky throw, keep the rest of the scene (orbits, labels, camera) running. */
class Contain extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error("Scene content failed", e); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** The full-bleed live solar system. Tap a body (within 32 px) to fly to it. */
export function Scene() {
  const down = useRef<{ x: number; y: number } | null>(null);
  const selected = useStore((s) => s.selected);
  const reduced = useSyncExternalStore(onReduce, () => reduce?.matches ?? false);

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const start = down.current;
    down.current = null;
    const cam = registry.camera, host = registry.canvasHost;
    if (!start || !cam || !host || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    const r = host.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null as null | (typeof BODIES)[number]["id"], bestD = 32;
    for (const b of BODIES) {
      const h = registry.bodies[b.id];
      if (!h) continue;
      tmp.copy(h.group.position).project(cam);
      if (tmp.z > 1) continue;
      const d = Math.hypot((tmp.x * 0.5 + 0.5) * r.width - x, (-tmp.y * 0.5 + 0.5) * r.height - y);
      if (d < bestD) { best = b.id; bestD = d; }
    }
    if (best) selectBody(best);
  }

  return (
    <div
      className="scene"
      ref={(el) => { registry.canvasHost = el; }}
      onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={onPointerUp}
      role="img"
      aria-label="3D view of the solar system at the time on the clock. Use the planet list to fly to a planet."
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
          if (import.meta.env.DEV) Object.assign(window, { __gl: gl, __camera: camera, __registry: registry });
        }}
      >
        <Contain>
          <Suspense fallback={null}>
            <Sky />
            <Bodies />
            <DetailDirector selected={selected} />
          </Suspense>
        </Contain>
        <Orbits />
        <OrbitControls makeDefault enableDamping minDistance={1.2} maxDistance={600} />
        <Clockwork />
        <CameraRig />
        <LabelUpdater />
        <Effects />
      </Canvas>
    </div>
  );
}
