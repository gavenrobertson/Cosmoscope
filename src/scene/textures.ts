// Planet textures (docs/plans/planet-detail.md): KTX2 tiers built by scripts/build-textures.mjs.
// The overview uses 1k maps; the selected body loads the largest tier this device takes.
import * as THREE from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

export const OVERVIEW = 1024;

let ktx2: KTX2Loader | null = null;  // UASTC normal maps
let etc1s: KTX2Loader | null = null; // ETC1S color and data maps
let renderer: THREE.WebGLRenderer | null = null;
let manifest: Record<string, number[]> = {};
let anisotropy = 1;
/** Largest tier this device gets: 8k needs 8192 px textures and (where reported) 4 GB of memory. */
export let maxTier = 4096;

const cache = new Map<string, Promise<THREE.Texture>>();
const png = new THREE.TextureLoader();

/**
 * Loader, tier limit and manifest. Call with the renderer before any load; later calls with the
 * same renderer share the first. A new renderer (the canvas remounted) starts over.
 */
let ready: Promise<void> | null = null;
export function initTextures(gl: THREE.WebGLRenderer) {
  if (ready && renderer === gl) return ready;
  if (renderer) {
    ktx2?.dispose();
    etc1s?.dispose();
    cache.clear(); // textures of the old renderer can't be drawn by the new one
  }
  renderer = gl;
  ktx2 = new KTX2Loader().setWorkerLimit(2).detectSupport(gl);
  // ETC1S holds no more than BC1 does, so on desktop transcode it to BC1 (half a byte per texel)
  // rather than BC7 (a byte): 8k maps take 22 MB of GPU memory instead of 45. Phones use ETC1 either way.
  etc1s = new KTX2Loader().setWorkerLimit(2).detectSupport(gl);
  const cfg = (etc1s as unknown as { workerConfig: Record<string, boolean> }).workerConfig;
  if (cfg.dxtSupported) cfg.bptcSupported = false;
  anisotropy = gl.capabilities.getMaxAnisotropy();
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  maxTier = gl.capabilities.maxTextureSize >= 8192 && memory >= 4 ? 8192 : 4096;
  // Without a manifest every map falls back to the stand-in: gray planets, not an empty scene.
  return (ready = fetch("/textures/manifest.json")
    .then((r) => { if (!r.ok) throw new Error(`manifest: ${r.status}`); return r.json() as Promise<Record<string, number[]>>; })
    .then((m) => { manifest = m; })
    .catch((e) => { console.warn("Textures unavailable", e); manifest = {}; }));
}

export function hasMap(key: string) {
  return !!manifest[key];
}

/** The largest built tier at or under `want`, or the smallest if none is. */
export function pickTier(key: string, want: number) {
  const tiers = manifest[key] ?? [];
  return tiers.filter((t) => t <= want).pop() ?? tiers[0] ?? 0;
}

const id = (key: string, size: number) => `${key}-${size}`;

// Stands in for a map that wasn't built or didn't load, so a missing file never breaks the scene.
const missing = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
missing.needsUpdate = true;
export const isMissing = (t: THREE.Texture) => t === missing;

/**
 * Loads one map tier (cached). The texture is uploaded to the GPU before it resolves, so swapping
 * it in doesn't stall a frame. Never rejects: a failed load resolves to the stand-in and leaves
 * the cache, so the next request tries again.
 */
export function loadMap(key: string, size: number) {
  if (!size) return Promise.resolve(missing);
  const k = id(key, size);
  let p = cache.get(k);
  if (!p) {
    const loader = key.endsWith("/normal") ? ktx2! : etc1s!;
    p = loader.loadAsync(`/textures/${key}-${size}.ktx2`).then((t) => {
      t.anisotropy = anisotropy;
      t.wrapS = THREE.RepeatWrapping; // no seam at 180° longitude
      renderer!.initTexture(t);
      return t;
    }, (e) => {
      console.warn(`Texture ${k} failed`, e);
      if (cache.get(k) === p) cache.delete(k);
      return missing;
    });
    cache.set(k, p);
  }
  return p;
}

/** Frees one map tier. Overview tiers stay loaded for good. */
export function releaseMap(key: string, size: number) {
  if (size <= OVERVIEW) return;
  const k = id(key, size), p = cache.get(k);
  cache.delete(k);
  p?.then((t) => { if (t !== missing) t.dispose(); });
}

/**
 * Saturn's ring profile. It varies only with radius, so anisotropic filtering would add no detail;
 * it would only pick a sharper mip from the short screen axis and the ringlets would alias into moiré.
 */
export function loadPng(path: string): Promise<THREE.Texture | undefined> {
  return png.loadAsync(path).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, (e) => { console.warn(`Texture ${path} failed`, e); return undefined; });
}

/**
 * Closest camera distance, in body radii, at which a map `width` texels around still gives
 * at least one texel per device pixel at the center of the disk:
 * d/r = 1 + π·H / (W·tan(fov/2)), with H the drawing buffer height.
 */
export function sharpDistance(width: number, bufferHeight: number, fovDeg: number) {
  return 1 + (Math.PI * bufferHeight) / (width * Math.tan(THREE.MathUtils.degToRad(fovDeg / 2)));
}
