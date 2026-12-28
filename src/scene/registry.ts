// Shared handles between the 3D scene (inside the Canvas) and DOM overlays (outside it).
import type { OrbitControls } from "three-stdlib";
import * as THREE from "three";
import { CRAFT_IDS, isCraft, type BodyId, type CraftId, type TargetId } from "../lib/astro";

export type DetailLevel = "overview" | "high";

export interface BodyHandle {
  group: THREE.Group;
  /** True radius in scene units: what the camera frames and flies to. */
  radius: number;
  /** Radius as drawn now: from far off, bodies are drawn larger than true (enlarge, Body.tsx). */
  readonly drawn: number;
  hasRing: boolean;
  /** North pole direction in the scene (the ring plane's normal for Saturn). */
  pole: THREE.Vector3;
  /** Width in texels of the color map showing now (sets how close the camera may go). */
  readonly texWidth: number;
  /** How far past the disk its glow reaches, as a multiple of the disk's radius on screen (the Sun's corona). */
  readonly glowScale: number;
  /** Per-frame work that depends on the camera, run before anything draws. */
  frame(camera: THREE.Camera, height: number): void;
  setLevel(level: DetailLevel): void;
  setTime(date: Date): void;
}

/** A spacecraft: a point, marked by a small square in the label layer. */
export interface CraftHandle {
  position: THREE.Vector3;
  /** The layer is on, and the time on the clock is within its path. */
  flying: boolean;
  /** Showing on screen now: flying, in front of the camera and not behind a planet (LabelUpdater). */
  shown: boolean;
  marker: HTMLElement | null;
}

export const registry: {
  bodies: Partial<Record<BodyId, BodyHandle>>;
  crafts: Record<CraftId, CraftHandle>;
  labels: Partial<Record<TargetId, HTMLDivElement>>;
  mark: HTMLDivElement | null;
  /** The day ticks on the orbits (labels keep off them). */
  ticks: THREE.LineSegments[];
  /** The year ticks on the followed spacecraft's path. */
  craftTicks: THREE.LineSegments | null;
  /** The Light delay layer (Light.tsx): its line, as pairs of points, its ticks, and the front of a pulse crossing it. */
  light: { points: Float32Array; pieces: number; version: number; shown: boolean };
  lightTicks: THREE.LineSegments | null;
  pulse: THREE.Vector3;
  /** The camera is close to a body: the other orbits, and the spacecraft's paths, step back (Orbits). */
  closeUp: boolean;
  camera: THREE.PerspectiveCamera | null;
  canvasHost: HTMLDivElement | null;
  /** How far from a followed planet the camera frames it, or 0 (CameraRig). */
  framed: number;
  /** The scene's orbit controls, for the view steps (viewSteps.ts) outside the Canvas. */
  controls: OrbitControls | null;
  /** Ends a camera flight at once, at its destination (CameraRig); does nothing between flights. */
  endFlight: () => void;
} = {
  bodies: {},
  crafts: Object.fromEntries(CRAFT_IDS.map((id) => [id, { position: new THREE.Vector3(), flying: false, shown: false, marker: null }])) as unknown as Record<CraftId, CraftHandle>,
  labels: {}, mark: null, ticks: [], craftTicks: null, light: { points: new Float32Array(0), pieces: 0, version: 0, shown: false }, lightTicks: null, pulse: new THREE.Vector3(), closeUp: false, framed: 0, camera: null, canvasHost: null, controls: null, endFlight: () => {},
};

/** Where something is now, or null while it isn't in the scene. */
export const spotOf = (id: TargetId): THREE.Vector3 | null =>
  isCraft(id) ? (registry.crafts[id].flying ? registry.crafts[id].position : null) : registry.bodies[id]?.group.position ?? null;
