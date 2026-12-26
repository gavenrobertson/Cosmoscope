// Planet textures (docs/plans/planet-detail.md): KTX2 tiers built by scripts/build-textures.mjs.
// The overview uses 1k maps; a body the camera has flown to loads the largest tier this device takes.
import * as THREE from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

export const OVERVIEW = 1024;

let ktx2: KTX2Loader | null = null;  // UASTC normal maps
let etc1s: KTX2Loader | null = null; // ETC1S color and data maps
let renderer: THREE.WebGLRenderer | null = null;
let manifest: Record<string, number[]> = {};
let anisotropy = 1;
/** Largest tier this device gets: 8k needs 8192 px textures and a reported 4 GB of memory. */
export let maxTier = 4096;

// Each tier is loaded once and counted per holder; it's freed when the last holder lets go.
const cache = new Map<string, { map: Promise<THREE.Texture>; holders: number }>();
// Every map on the GPU of the current renderer: its cache entry and its file. Its pixel data is
// dropped once uploaded (see upload), so a lost WebGL context is refilled from the files.
const live = new Map<THREE.Texture, { k: string; file: string; size: number }>();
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
    live.clear();  // ...and a late release of one leaves the new renderer's alone
  }
  renderer = gl;
  gl.domElement.addEventListener("webglcontextlost", () => { if (renderer === gl) holdUploads(); });
  gl.domElement.addEventListener("webglcontextrestored", () => { if (renderer === gl) refill(); });
  // Two loaders, because the color maps need BC7 turned off (below). Each starts its transcoder
  // workers on its first load, and normal maps load only for a body the camera has flown to, so
  // the overview runs one transcoder. One worker is enough for the one or two normal maps in use.
  ktx2 = new KTX2Loader().setWorkerLimit(1).detectSupport(gl);
  // ETC1S holds no more than BC1 does, so on desktop transcode it to BC1 (half a byte per texel)
  // rather than BC7 (a byte): 8k maps take 22 MB of GPU memory instead of 45. Phones use ETC1 either way.
  etc1s = new KTX2Loader().setWorkerLimit(2).detectSupport(gl);
  const cfg = (etc1s as unknown as { workerConfig: Record<string, boolean> }).workerConfig;
  if (cfg.dxtSupported) cfg.bptcSupported = false;
  anisotropy = gl.capabilities.getMaxAnisotropy();
  // Safari and Firefox don't report memory: they get 4k, since small phones can't be told apart.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 0;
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

const loaderFor = (file: string) => (file.includes("/normal-") ? ktx2! : etc1s!);
const EMPTY = new Uint8Array(0);

/**
 * Sends a map to the GPU, then drops its pixel data: once uploaded, a copy in the JS heap would
 * only double the memory the map takes (phones share one memory between the two).
 */
function upload(t: THREE.Texture) {
  // A map that lands while the context is lost keeps its data and waits (version 0, as in
  // holdUploads): refill sends it once the context is back.
  if (renderer!.getContext().isContextLost()) { t.version = 0; return; }
  renderer!.initTexture(t);
  for (const m of t.mipmaps as THREE.CompressedTextureMipmap[]) m.data = EMPTY;
}

// While the context is lost, three would upload the emptied maps again: version 0 tells it to
// wait (the planets draw unmapped for a moment) until refill brings the data back.
function holdUploads() {
  for (const t of live.keys()) t.version = 0;
}
function refill() {
  for (const [t, { file }] of live) {
    const kept = (t.mipmaps as THREE.CompressedTextureMipmap[])[0]?.data;
    if (kept && kept.length) { t.needsUpdate = true; upload(t); continue; } // landed while lost
    loaderFor(file).loadAsync(file).then((fresh) => {
      if (!live.has(t)) return; // freed meanwhile
      t.mipmaps = fresh.mipmaps;
      t.needsUpdate = true;
      upload(t);
    }, (e) => console.warn(`Texture ${file} failed to reload`, e));
  }
}

/**
 * Loads one map tier (cached), for one holder: pass what it resolves to to releaseMap when done.
 * The texture is uploaded to the GPU before it resolves, so swapping it in doesn't stall a frame.
 * Never rejects: a failed load resolves to the stand-in and leaves the cache, so the next request
 * tries again. `onBytes` hears how much of the file has come, if this call is the one that loads it.
 */
export function loadMap(key: string, size: number, onBytes?: (bytes: number) => void) {
  if (!size) return Promise.resolve(missing);
  const k = id(key, size);
  let entry = cache.get(k);
  if (!entry) {
    const file = `/textures/${key}-${size}.ktx2`;
    const e: { map: Promise<THREE.Texture>; holders: number } = { holders: 0, map: loaderFor(file).loadAsync(file, onBytes && ((e) => onBytes(e.loaded))).then((t) => {
      t.anisotropy = anisotropy;
      t.wrapS = THREE.RepeatWrapping; // no seam at 180° longitude
      upload(t);
      live.set(t, { k, file, size });
      return t;
    }, (err) => {
      console.warn(`Texture ${k} failed`, err);
      if (cache.get(k) === e) cache.delete(k);
      return missing;
    }) };
    cache.set(k, entry = e);
  }
  entry.holders++;
  return entry.map;
}

/**
 * Lets go of one hold on a map loadMap gave; the last one frees it. Overview tiers stay loaded for
 * good; the stand-in and a map of an old renderer are left alone.
 */
export function releaseMap(t: THREE.Texture | undefined) {
  const m = t && live.get(t);
  if (!m || m.size <= OVERVIEW) return;
  const entry = cache.get(m.k);
  if (entry && --entry.holders > 0) return;
  cache.delete(m.k);
  live.delete(t);
  t.dispose();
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
