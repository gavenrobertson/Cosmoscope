import { Suspense, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BODIES } from "../lib/astro";
import { selectBody } from "../state/store";
import { Body } from "./Body";
import { Sky } from "./Sky";
import { Orbits } from "./Orbits";
import { Clockwork } from "./Clockwork";
import { CameraRig } from "./CameraRig";
import { Effects } from "./Effects";
import { LabelUpdater } from "./LabelUpdater";
import { registry } from "./registry";
import "./scene.css";

const tmp = new THREE.Vector3();

/** The full-bleed live solar system. Tap a body (within 32 px) to fly to it. */
export function Scene() {
  const down = useRef<{ x: number; y: number } | null>(null);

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
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ fov: 38, near: 0.05, far: 3000, position: [20, 50, 60] }}
      >
        <ambientLight intensity={0.04} />
        <pointLight intensity={3.2} distance={0} decay={0} />
        <Suspense fallback={null}>
          <Sky />
          {BODIES.map((b) => <Body key={b.id} def={b} />)}
        </Suspense>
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
