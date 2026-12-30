import { useEffect, useLayoutEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useStore } from "../state/store";
import { registry } from "../scene/registry";
import { stepForKey } from "../scene/viewSteps";
import { useMedia, WIDE } from "../ui/Sheet";
import { Follow } from "./Follow";
import { isSmall, loadGround, type Ground, type Stop } from "./ground";
import { freeBand, MarsRig, marks, NEAREST } from "./MarsRig";
import { Route } from "./Route";
import { theRover, useRover } from "./rovers";
import { Terrain } from "./Terrain";
import { useSol } from "./useSol";
import "../scene/scene.css";

/** Loads the ground for this screen, again after a failure (tries). */
function Loader({ tries, onGround, onFailed }: { tries: number; onGround: (g: Ground) => void; onFailed: () => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    let left = false;
    const { maxTextureSize, getMaxAnisotropy } = gl.capabilities;
    loadGround(theRover(), isSmall(maxTextureSize), getMaxAnisotropy()).then((g) => { if (left) g.picture.dispose(); else onGround(g); }, (e) => {
      console.warn("The Mars ground didn't load", e);
      if (!left) onFailed();
    });
    return () => { left = true; };
  }, [gl, tries, onGround, onFailed]);
  return null;
}

/** The sol the rover's place is known for: the one shown, or the last one reported. */
function PlacedOn({ stops }: { stops: Stop[] }) {
  return <>Sol {Math.min(useSol(), stops[stops.length - 1].sol)}</>;
}

/** The ground round the rover's route, full-bleed, with the rover and its way there on it. */
export function MarsScene({ ground, onGround }: { ground: Ground | null; onGround: (g: Ground) => void }) {
  const [state, setState] = useState<"loading" | "failed" | "shown">("loading");
  const [tries, setTries] = useState(0);
  const { name } = useRover();
  const wide = useMedia(WIDE), covered = useStore((s) => s.sheet !== null) && !wide;
  const [failed] = useState(() => () => setState("failed")), [shown] = useState(() => () => setState("shown"));
  useEffect(() => () => ground?.picture.dispose(), [ground]);
  // Until the ground is here and the rig measures them, the message needs to know what the panels leave open.
  useLayoutEffect(() => {
    if (state === "shown") return;
    const measure = () => { freeBand(innerWidth, innerHeight); };
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of document.querySelectorAll(".rail, .clock, .scene")) ro.observe(el);
    return () => ro.disconnect();
  }, [state]);

  return (
    <>
      <div
        className="scene"
        ref={(el) => { registry.canvasHost = el; }}
        onKeyDown={(e) => { if (stepForKey(e)) e.preventDefault(); }}
        tabIndex={0}
        inert={covered || state !== "shown"}
        role="application"
        aria-roledescription="3D view"
        aria-label={`The ground round ${name}'s route`}
        aria-describedby="scene-keys"
      >
        <Canvas
          dpr={[1, 2]}
          // Nothing moves here on its own: a frame is drawn when the view turns, the page changes or the Sun has moved on.
          frameloop="demand"
          gl={{ antialias: true, preserveDrawingBuffer: import.meta.env.DEV }}
          camera={{ fov: 38, near: 0.05, far: 160, position: [0, 20, 0] }}
          onCreated={({ gl, camera }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            if (import.meta.env.DEV) Object.assign(window, { __gl: gl, __camera: camera, __registry: registry });
          }}
        >
          <OrbitControls makeDefault enableDamping enablePan={false} minDistance={NEAREST} minPolarAngle={0.02} />
          {ground ? (
            <>
              <Follow ground={ground} />
              <Terrain ground={ground} onShown={shown} />
              <Route ground={ground} />
              <MarsRig ground={ground} />
            </>
          ) : <Loader tries={tries} onGround={onGround} onFailed={failed} />}
        </Canvas>
      </div>
      <p className="visually-hidden" id="scene-keys">Arrow keys turn the view. Plus and minus zoom. Zoomed out, it shows the whole route. The sol ruler moves the rover along it.</p>
      <div className="scene-focus" aria-hidden="true">
        <p className="scene-keys label-mono" data-obstacle><span className="scene-keys-arrows">← → ↑ ↓</span> Turn · + − Zoom</p>
      </div>
      <div className="labels" aria-hidden="true">
        <i className="craft-marker landing-marker" ref={(el) => { marks.site = el; }} />
        <i className="craft-marker" ref={(el) => { marks.rover = el; }} />
        <div className="label is-backed" data-backing ref={(el) => { marks.landing = el; }}><span className="label-name">Landing site</span></div>
        <div className="label is-selected is-backed" data-backing ref={(el) => { marks.name = el; }}>
          <span className="label-name">{name}</span><span className="label-val">{ground && <PlacedOn stops={ground.stops} />}</span>
        </div>
        <div className="mark rover-mark" ref={(el) => { marks.bracket = el; }}><i className="tl" /><i className="tr" /><i className="bl" /><i className="br" /></div>
      </div>
      {state !== "shown" && (
        <div className="ground-state" role="status">
          <p className="label-mono">{state === "loading" ? "Loading the ground" : "The ground didn\u2019t load."}</p>
          {state === "failed" && <button type="button" className="rail-action" onClick={() => { document.getElementById("page-title")?.focus(); setState("loading"); setTries(tries + 1); }}>Try again</button>}
        </div>
      )}
    </>
  );
}
