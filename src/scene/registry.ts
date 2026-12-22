// Shared handles between the 3D scene (inside the Canvas) and DOM overlays (outside it).
import type * as THREE from "three";
import type { OrbitControls } from "three-stdlib";
import type { BodyId } from "../lib/astro";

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

export const registry: {
  bodies: Partial<Record<BodyId, BodyHandle>>;
  labels: Partial<Record<BodyId, HTMLDivElement>>;
  mark: HTMLDivElement | null;
  /** The day ticks on the orbits (labels keep off them). */
  ticks: THREE.LineSegments[];
  camera: THREE.PerspectiveCamera | null;
  canvasHost: HTMLDivElement | null;
  /** The scene's orbit controls, for the view steps (viewSteps.ts) outside the Canvas. */
  controls: OrbitControls | null;
  /** Ends a camera flight at once, at its destination (CameraRig); does nothing between flights. */
  endFlight: () => void;
} = { bodies: {}, labels: {}, mark: null, ticks: [], camera: null, canvasHost: null, controls: null, endFlight: () => {} };
