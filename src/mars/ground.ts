// The ground round a rover's route, and the route on it (public/mars, built by scripts/build-mars.py).
// The scene is in kilometres at true scale: x east, y up from the landing site's height, z south, 0 at the map's middle.
import * as THREE from "three";
import type { Rover } from "./rovers";

interface GroundFile { cols: number; rows: number; low: number; step: [number, number]; east: number; north: number; radius: number }
/** From the Worker (worker/route.ts), or as saved at the last publish (scripts/build-route.mjs). The end of a sol the rover drove on: sol, NASA's site and drive numbers, metres east and south of the corner, height, metres driven, and, where the total is too rounded to say, metres driven that sol, then any older site and drive numbers of the same place. */
type StopRow = [number, number, number, number, number, number, number, number?, ...number[]];
interface RouteFile { fetched: string; stops: StopRow[]; line: { at: number[]; sol: number[] }[] }

export interface Stop { sol: number; site: number; drive: number; /** Older numbers of the same place: site, drive, site, drive. */ was: number[]; at: THREE.Vector3; lat: number; lon: number; heightM: number; drivenM: number; /** Metres driven that sol. */ droveM: number; /** Its point on the track. */ point: number }
export interface Ground {
  cols: number; rows: number;
  /** Kilometres between points, east and south. */
  dx: number; dz: number;
  /** Heights in kilometres, row by row from the north-west corner. */
  h: Float32Array;
  /** Half the map's size, in kilometres. */
  halfX: number; halfZ: number;
  picture: THREE.Texture;
  stops: Stop[];
  /** The driven line, point by point: x, y, z; how far along it is, in km; the sol it was driven; and whether a new piece starts there. */
  track: { at: Float32Array; km: Float32Array; sol: Uint16Array; starts: Uint8Array };
}

async function file(name: string) {
  const r = await fetch(name);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r;
}

/** Heights as scripts/build-mars.py packs them: steps of 0.1 m from the point before, low bytes, then high ones. */
async function heights(name: string, cols: number, rows: number, low: number, zero: number) {
  const bytes = new Uint8Array(await new Response((await file(name)).body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const n = cols * rows, h = new Float32Array(n);
  if (bytes.length !== 2 * n) throw new Error(`${name}: ${bytes.length} bytes`);
  let start = 0, v = 0;
  for (let i = 0; i < n; i++) {
    const d = ((bytes[i] | (bytes[n + i] << 8)) << 16) >> 16;
    if (i % cols === 0) v = start += d; else v += d;
    h[i] = (v / 10 + low - zero) / 1000;
  }
  return h;
}

/** NASA's route as it is today. If that's slow to come or doesn't, the one the site was published with. */
async function routeFile({ files, api }: Rover): Promise<RouteFile> {
  const saved = file(`${files}route.json`).then((r) => r.json() as Promise<RouteFile>);
  saved.catch(() => {}); // only wanted if today's doesn't come
  try {
    const r = await fetch(`${api}route`, { signal: AbortSignal.timeout(3000) });
    const today = r.ok ? await r.json() as RouteFile : null;
    if (today?.stops.length && today.line.length) return today;
  } catch { /* the saved one, then */ }
  return saved;
}

/** Small screens and small graphics chips get the heights every 40 m and the picture at 11 m. */
export const isSmall = (maxTexture: number) => maxTexture < 4096 || Math.min(screen.width, screen.height) < 768;

export async function loadGround(rover: Rover, small: boolean, anisotropy: number): Promise<Ground> {
  const picture = new THREE.TextureLoader().loadAsync(`${rover.files}picture-${small ? 11 : 6}.webp`);
  picture.catch(() => {}); // awaited below, after the files that say more about what went wrong
  const [g, r] = await Promise.all([file(`${rover.files}ground.json`).then((r) => r.json() as Promise<GroundFile>), routeFile(rover)]);
  const k = small ? 2 : 1, cols = g.cols / k, rows = g.rows / k;
  const zero = r.stops[0][5];
  const h = await heights(`${rover.files}ground-${small ? 40 : 20}.bin`, cols, rows, g.low, zero);
  const halfX = (g.cols * g.step[0]) / 2000, halfZ = (g.rows * g.step[1]) / 2000;
  const ground: Ground = { cols, rows, dx: (g.step[0] * k) / 1000, dz: (g.step[1] * k) / 1000, h, halfX, halfZ, picture: await picture, stops: [], track: null! };
  ground.track = laid(ground, r.line);
  /** The last point driven by the end of a sol. */
  let point = 0;
  const upTo = (sol: number) => { while (point + 1 < ground.track.sol.length && ground.track.sol[point + 1] <= sol) point++; return point; };
  const squeeze = g.step[0] / g.step[1];
  ground.stops = r.stops.map(([sol, site, drive, x, z, heightM, drivenM, droveM, ...was], i) => ({
    sol, site, drive, was, heightM, drivenM, droveM: droveM ?? drivenM - (r.stops[i - 1]?.[6] ?? 0), point: upTo(sol),
    at: onGround(ground, x / 1000 - halfX, z / 1000 - halfZ),
    lat: ((g.north - z) / g.radius) * THREE.MathUtils.RAD2DEG,
    lon: ((g.east + x / squeeze) / g.radius) * THREE.MathUtils.RAD2DEG,
  }));
  const t = ground.picture;
  // Brightness only: one byte a pixel on the graphics chip, not four. Its rows run south, like the heights.
  t.format = THREE.RedFormat; t.internalFormat = "R8"; t.colorSpace = THREE.NoColorSpace; t.flipY = false;
  t.anisotropy = anisotropy; t.needsUpdate = true;
  return ground;
}

/** Height at a place, between the four points round it (each stands for the middle of its square). */
export function heightAt(g: Ground, x: number, z: number) {
  const c = THREE.MathUtils.clamp((x + g.halfX) / g.dx - 0.5, 0, g.cols - 1.001), r = THREE.MathUtils.clamp((z + g.halfZ) / g.dz - 0.5, 0, g.rows - 1.001);
  const i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j, k = j * g.cols + i;
  return (g.h[k] * (1 - u) + g.h[k + 1] * u) * (1 - v) + (g.h[k + g.cols] * (1 - u) + g.h[k + g.cols + 1] * u) * v;
}
export const onGround = (g: Ground, x: number, z: number) => new THREE.Vector3(x, heightAt(g, x, z), z);

/** The line laid on the ground: long straight parts get points between, so they follow the rises. */
function laid(g: Ground, line: RouteFile["line"]): Ground["track"] {
  const at: number[] = [], sols: number[] = [], starts: number[] = [], step = Math.min(g.dx, g.dz);
  const put = (x: number, z: number, sol: number, start: boolean) => { at.push(x, heightAt(g, x, z), z); sols.push(sol); starts.push(+start); };
  for (const { at: a, sol } of line) for (let i = 0; i < a.length; i += 2) {
    const x = a[i] / 1000 - g.halfX, z = a[i + 1] / 1000 - g.halfZ;
    if (i) {
      const [px, pz] = [a[i - 2] / 1000 - g.halfX, a[i - 1] / 1000 - g.halfZ], n = Math.ceil(Math.hypot(x - px, z - pz) / step);
      for (let k = 1; k < n; k++) put(px + ((x - px) * k) / n, pz + ((z - pz) * k) / n, sol[i / 2], false);
    }
    put(x, z, sol[i / 2], !i);
  }
  const km = new Float32Array(sols.length);
  for (let i = 1; i < km.length; i++) km[i] = km[i - 1] + Math.hypot(at[3 * i] - at[3 * i - 3], at[3 * i + 1] - at[3 * i - 2], at[3 * i + 2] - at[3 * i - 1]);
  return { at: new Float32Array(at), km, sol: new Uint16Array(sols), starts: new Uint8Array(starts) };
}

/** Where the rover was on a sol: the last stop up to it, at the end of that sol's drive. Before its first drive, the landing site. */
export function stopOn(stops: Stop[], sol: number) {
  let lo = 0, hi = stops.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (stops[m].sol <= sol) lo = m; else hi = m - 1; }
  return stops[lo];
}

/** Whether the ground hides a place from the camera: walks the sight line, a little above the ground at its end. */
export function hidden(g: Ground, from: THREE.Vector3, to: THREE.Vector3) {
  for (let i = 1; i < 96; i++) {
    const k = i / 96, x = from.x + (to.x - from.x) * k, z = from.z + (to.z - from.z) * k;
    if (Math.abs(x) < g.halfX && Math.abs(z) < g.halfZ && heightAt(g, x, z) > from.y + (to.y + 0.01 - from.y) * k) return true;
  }
  return false;
}

/** How each point leans, as the east and south parts of its upright: the shading's detail at any distance. */
export function leanMap(g: Ground, mipmaps: boolean) {
  const { cols, rows, h, dx, dz } = g, d = new Uint16Array(cols * rows * 2);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i, l = i ? 1 : 0, r = i < cols - 1 ? 1 : 0, u = j ? cols : 0, b = j < rows - 1 ? cols : 0;
    const e = (h[k + r] - h[k - l]) / ((l + r) * dx), s = (h[k + b] - h[k - u]) / (((u ? 1 : 0) + (b ? 1 : 0)) * dz), n = 1 / Math.hypot(e, 1, s);
    d[2 * k] = THREE.DataUtils.toHalfFloat(-e * n);
    d[2 * k + 1] = THREE.DataUtils.toHalfFloat(-s * n);
  }
  const t = new THREE.DataTexture(d, cols, rows, THREE.RGFormat, THREE.HalfFloatType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mipmaps;
  t.needsUpdate = true;
  return t;
}

const EDGE = 0.004; // km: how much height the edge of a shadow takes to go from dark to light
/**
 * The shadows the ground casts on itself, on a 40 m grid, as a texture (255 is lit). Walks the map away from the Sun,
 * carrying the height of the shadow along; a whole map takes a few milliseconds.
 */
export class Shadows {
  readonly texture: THREE.DataTexture;
  private readonly h: Float32Array;
  private readonly roof: Float32Array;
  private readonly cols: number;
  private readonly rows: number;
  private readonly dx: number;
  private readonly dz: number;
  constructor(g: Ground) {
    const k = g.cols > 600 ? 2 : 1;
    this.cols = g.cols / k; this.rows = g.rows / k; this.dx = g.dx * k; this.dz = g.dz * k;
    this.h = new Float32Array(this.cols * this.rows);
    for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) this.h[j * this.cols + i] = g.h[j * k * g.cols + i * k];
    this.roof = new Float32Array(this.h.length);
    this.texture = new THREE.DataTexture(new Uint8Array(this.h.length), this.cols, this.rows, THREE.RedFormat, THREE.UnsignedByteType);
    this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter;
    this.texture.unpackAlignment = 1;
  }
  /** sun: towards it, as [east, up, south]. */
  cast([e, up, s]: readonly [number, number, number]) {
    const { cols, rows, h, roof } = this, out = this.texture.image.data as Uint8Array;
    this.texture.needsUpdate = true;
    if (up <= 0) { out.fill(0); return; }
    // One step towards the Sun is a whole row or column, and part of one the other way.
    const a = e / this.dx, b = s / this.dz, big = Math.max(Math.abs(a), Math.abs(b));
    if (big < 1e-6) { out.fill(255); return; }
    const byRow = Math.abs(b) >= Math.abs(a), way = Math.sign(byRow ? b : a), side = (byRow ? a : b) / big, fall = up / big;
    const n = byRow ? rows : cols, m = byRow ? cols : rows, one = byRow ? cols : 1, across = byRow ? 1 : cols;
    for (let q = 0; q < n; q++) {
      const line = way > 0 ? n - 1 - q : q; // from the side the Sun is on
      for (let p = 0; p < m; p++) {
        const k = line * one + p * across, from = p + side, f = Math.floor(from), t = from - f;
        let top = -Infinity;
        if (q && f >= 0 && f + 1 < m) {
          const k0 = (line + way) * one + f * across, k1 = k0 + across;
          top = Math.max(h[k0], roof[k0]) * (1 - t) + Math.max(h[k1], roof[k1]) * t - fall;
        }
        roof[k] = top;
        out[k] = 255 * (1 - THREE.MathUtils.smoothstep(top - h[k], -EDGE / 2, EDGE / 2));
      }
    }
  }
}
