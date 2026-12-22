// Turn, tilt and zoom in steps, the same step for a key on the 3D view and a View button
// (docs/plans/scene-controls.md). Done with the orbit controls' public API, so the zoom limit
// (minDistance), maxDistance and the polar limits apply as they do to a drag.
import * as THREE from "three";
import type { OrbitControls } from "three-stdlib";
import { inbound } from "../state/arrival";
import { getState } from "../state/store";
import { registry } from "./registry";

/** One turn or tilt step. */
export const STEP = 15 * THREE.MathUtils.DEG2RAD;
/** One zoom step: in is distance × 0.8, out is distance × 1.25. */
const ZOOM = 0.8;

// With damping on, the controls ease to a step over about a second (damping is per frame, so longer on a
// slow device), so a second step pressed before the first has landed starts from where the first was going,
// not from where the camera has got to (or the rest of the first step is lost). A drag or a wheel, a
// flight, the camera arriving, or a few seconds forget it.
const ARRIVED = 0.2 * THREE.MathUtils.DEG2RAD;
let goal: { theta: number; phi: number; until: number; flight: number; controls: OrbitControls } | null = null;
const watched = new WeakSet<OrbitControls>();
function controls() {
  const c = registry.controls;
  if (c && !watched.has(c)) {
    watched.add(c);
    c.addEventListener("start", () => { goal = null; });
  }
  return c;
}

/**
 * Turns the view round its centre (the selected body, or the Sun in the overview): dx steps round
 * (positive turns the scene left, as a drag to the left does), dy steps over or under it (positive
 * tilts the scene up, as a drag upwards does). A flight in progress ends first, so the step isn't lost.
 */
export function turn(dx: number, dy: number) {
  const c = controls();
  if (!c || inbound.k < 1) return; // the flight in only hurries (CameraRig)
  registry.endFlight();
  const now = performance.now(), flight = getState().flight.id;
  const at = { theta: c.getAzimuthalAngle(), phi: c.getPolarAngle() };
  const under = (g: NonNullable<typeof goal>) => {
    const dTheta = Math.abs(THREE.MathUtils.euclideanModulo(g.theta - at.theta + Math.PI, 2 * Math.PI) - Math.PI);
    return dTheta > ARRIVED || Math.abs(g.phi - at.phi) > ARRIVED;
  };
  const from = c.enableDamping && goal && goal.controls === c && goal.flight === flight && now < goal.until && under(goal) ? goal : at;
  const theta = from.theta + dx * STEP;
  const phi = THREE.MathUtils.clamp(from.phi + dy * STEP, c.minPolarAngle, c.maxPolarAngle);
  if (dx) c.setAzimuthalAngle(theta);
  if (dy) c.setPolarAngle(phi);
  goal = { theta, phi, until: now + 4000, flight, controls: c };
}

/** One step in (dir 1) or out (dir -1), within the controls' distance limits. */
export function zoom(dir: 1 | -1) {
  const c = controls();
  if (!c || inbound.k < 1) return;
  registry.endFlight();
  if (dir > 0) c.dollyIn(ZOOM);
  else c.dollyOut(ZOOM);
}

/** The scene's keys: arrows turn and tilt (Shift turns 45°), plus and minus zoom. True if the key was one of them. */
export function stepForKey(e: { key: string; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }) {
  if (e.altKey || e.ctrlKey || e.metaKey) return false;
  const big = e.shiftKey ? 3 : 1;
  switch (e.key) {
    case "ArrowLeft": turn(big, 0); return true;
    case "ArrowRight": turn(-big, 0); return true;
    case "ArrowUp": turn(0, 1); return true;
    case "ArrowDown": turn(0, -1); return true;
    case "+": case "=": zoom(1); return true;
    case "-": case "_": case "\u2212": zoom(-1); return true;
    default: return false;
  }
}
