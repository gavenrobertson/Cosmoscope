// Shared handles between the 3D scene (inside the Canvas) and DOM overlays (outside it).
import type * as THREE from "three";
import type { BodyId } from "../lib/astro";

export interface BodyHandle {
  group: THREE.Group;
  radius: number;
  hasRing: boolean;
  setTime(date: Date): void;
}

export const registry: {
  bodies: Partial<Record<BodyId, BodyHandle>>;
  labels: Partial<Record<BodyId, HTMLDivElement>>;
  mark: HTMLDivElement | null;
  camera: THREE.PerspectiveCamera | null;
  canvasHost: HTMLDivElement | null;
} = { bodies: {}, labels: {}, mark: null, camera: null, canvasHost: null };
