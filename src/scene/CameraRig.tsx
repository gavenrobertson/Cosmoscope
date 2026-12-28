import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { BODIES, CRAFT_IDS, isCraft, scenePos, type BodyId, type TargetId } from "../lib/astro";
import { DAY } from "../lib/day";
import { cssMs } from "../lib/duration";
import { lineTimes, sourceOf, span, stream } from "../lib/light";
import { tokenNumber } from "../lib/oklch";
import { arrival as wayIn, inbound, settle } from "../state/arrival";
import { displayTime, getState } from "../state/store";
import { enlarge } from "./Body";
import { exposure } from "./exposure";
import { divePath, drift, easeInOut, turnPath, zoomPath } from "./flight";
import { LOOKS } from "./looks";
import { motion } from "./motion";
import { registry, spotOf } from "./registry";
import { sharpDistance } from "./textures";

const PHASE = 50 * THREE.MathUtils.DEG2RAD;

/**
 * Where the camera arrives: 50° off the Sun direction (a lit disk with the terminator in
 * view, where relief shows), on the side the camera came from. Ringed bodies: always on
 * the sunlit face of the rings, at least 17° above their plane.
 */
function arrival(bodyPos: THREE.Vector3, from: THREE.Vector3, ringPole: THREE.Vector3 | null) {
  const sun = bodyPos.clone().negate().normalize();
  const side = from.clone().addScaledVector(sun, -from.dot(sun));
  if (side.lengthSq() < 1e-6) side.set(0, 1, 0).addScaledVector(sun, -sun.y);
  side.normalize();
  if (side.y < 0) side.y *= 0.3; // prefer arriving from above the ecliptic
  const dir = sun.multiplyScalar(Math.cos(PHASE)).add(side.normalize().multiplyScalar(Math.sin(PHASE))).normalize();
  if (ringPole) {
    const lit = Math.sign(bodyPos.clone().negate().dot(ringPole)) || 1;
    const above = dir.dot(ringPole) * lit;
    if (above < 0.3) dir.addScaledVector(ringPole, lit * (0.3 - above)).normalize();
  }
  return dir;
}

/**
 * Where the camera stops at a spacecraft: just past it, looking back at the Sun, with north up, and tilt
 * radians above the line from the Sun, so the Sun and the planets show over it.
 */
function pastCraft(spot: THREE.Vector3, tilt: number) {
  const out = spot.clone().normalize();
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(out, -out.y).normalize();
  return out.multiplyScalar(Math.cos(tilt)).addScaledVector(north, Math.sin(tilt));
}

/** A view shift: how far the scene's centre moves, as fractions of the canvas (x left, y up). */
interface Shift { x: number; y: number }

interface Flight {
  /** Time done, 0 to 1. It counts frames' time, a tenth of a second each at most, so a stall never skips ahead. */
  k: number; last: number; dur: number;
  /** How fast it runs: 1, or easing up to HURRY once the visitor taps through the flight in. */
  rate: number; hurry: boolean;
  /** The flight in, and where on it this flight starts (0, or further on after a resize). */
  inbound: boolean; k0: number; dive: ((k: number) => number) | null;
  fromT: THREE.Vector3; toT: THREE.Vector3; toP: THREE.Vector3; follow: boolean;
  /** Where the camera started, from fromT. */
  start: THREE.Vector3;
  zoom: ReturnType<typeof zoomPath>; turn: ReturnType<typeof turnPath>;
  from: Shift; to: Shift;
}
const HURRY = 7;
/** lastFlight, when the view is to go back to the selected body: a flight, even if a link first cut to it. */
const BACK = -2;
/** The overview waits this long, in ms, for the clock to stop passing launches. */
const SETTLED = 400;
/** How far past a spacecraft the camera stops: this share of its distance from the Sun, and never inside a planet it's passing. */
const CRAFT_BACK = 0.3, CRAFT_NEAR = 3;
/** At a planet (a launch, a flyby) the view swings round to the planet's sunlit side, this far, between these many of its radii out. */
const LIT_TURN = 140 * THREE.MathUtils.DEG2RAD, LIT_FROM = 2, LIT_BY = 1.2;
/** How far clear of a planet the line of sight to a craft keeps, in its radii; how near a pole the camera may come, in radians. */
const CLEAR = 1.3, POLE = 0.05;
/** How quickly a followed craft's view catches up with the clock, in ms. */
const CARRY = 250;
/** Where a craft's view stands, and the turn over a pole it was kept from (carry). */
interface CraftView { spot: THREE.Vector3; dist: number; at: THREE.Spherical; over: number }
/** How far above it the Sun shows, and the largest the Sun's radius may look, as shares of the free band's height. */
const SUN_OVER = 0.3, SUN_SIZE = 0.16;
/**
 * The flight in: this far out to begin with, almost level with the orbits, and a turn before the overview's
 * angle that puts the centre of the Milky Way (ecliptic longitude 267°) in view beside the Sun, where it is.
 */
const DEEP = 1000, DEEP_TURN = -150 * THREE.MathUtils.DEG2RAD, DEEP_TILT = 5 * THREE.MathUtils.DEG2RAD;
/** How close it dives to the Sun, as a share of the overview's distance: inside Jupiter's orbit, above the planets. */
const DIVE_TO = 0.14;
/** The Sun close up, past its zoom limit, so its corona shows round it. */
const SUN_BACK = 1.25;
/** The UI comes in this far along it. */
const UI_AT = 0.8;

/**
 * Horizontal scene shift, as a fraction of the canvas width: the `--scene-shift-x` token, but at
 * least enough to center the scene in the space left of the rail where the rail is beside it
 * (768 px and up). The rail has a fixed width, so a fixed fraction under-shifts narrow screens.
 */
function shiftX(width: number) {
  const token = tokenNumber("--scene-shift-x");
  if (width < 768 || !width) return token;
  return Math.max(token, (tokenNumber("--rail-w") + tokenNumber("--inset")) / (2 * width));
}

interface Rect { x0: number; x1: number; y0: number; y1: number }

// The free band only changes with the layout, so it's measured once and again when the canvas changes
// size or the canvas, rail, clock or masthead boxes do (a phone's rail grows with the selected body), not
// every frame. Without ResizeObserver it's measured on every call.
// THIN is the least height, in px, the scene is framed in: thinner than that, a body beside the clock is larger.
const THIN = 50;
// loose is the same down to the ruler, behind the clock: a body's room where the band is too short. Null under 80 px.
// gap is loose between the clock (which grows a little as a crossing runs) and what's right of it.
let measured: { w: number; h: number; rect: Rect | null; loose: Rect | null; gap: Rect | null } | null = null;
const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { measured = null; });
const watched = new Set<Element>();
function watch(...els: (Element | null)[]) {
  for (const el of els) if (el && watcher && !watched.has(el)) { watched.add(el); watcher.observe(el); }
}
/** Stops watching every box (the view unmounted: its panels are gone), so detached elements can be collected. */
function unwatchAll() {
  watcher?.disconnect();
  watched.clear();
  measured = null;
}

/**
 * The free band, in canvas pixels: above the clock, and from 768 px up below the masthead and left of
 * the rail's panel (the rail is beside the scene there), or on phones below the rail (a block under the
 * masthead). Null if it can't be measured or is under THIN tall.
 */
function freeBand(width: number, height: number): Rect | null {
  if (measured && measured.w === width && measured.h === height) return measured.rect;
  const phone = width < 768;
  const host = registry.canvasHost, clock = document.querySelector(".clock"), rail = document.querySelector(".rail");
  const masthead = document.querySelector(".masthead"), top = phone ? rail : masthead;
  // On phones the View buttons are a block beside the clock.
  const buttons = phone ? document.querySelector(".view-controls") : null;
  watch(host, clock, rail, masthead, buttons);
  if (!host || !top || !clock || !height) return null; // not cached: measured again once the panels exist
  // Panels reach --space-3 past their boxes: on phones the rail's band and the clock's (live.css), and
  // from 768 px up the rail's beside the scene (base.css backing).
  const pad = tokenNumber("--space-3");
  const h = host.getBoundingClientRect();
  const y0 = top.getBoundingClientRect().bottom + (phone ? pad : 0) - h.top;
  const y1 = Math.min(clock.getBoundingClientRect().top, buttons?.getBoundingClientRect().top ?? Infinity) - (phone ? pad : 0) - h.top;
  const r = !phone && rail ? rail.getBoundingClientRect() : null;
  const x1 = r && r.width ? r.left - pad - h.left : width;
  // The scene's focus frame outlines the same band (scene.css), so the frame and the framing agree.
  // Measured lengths, not tokens; written whether or not the band is tall enough to frame a body in.
  const live = host.closest<HTMLElement>(".live");
  if (live) {
    live.style.setProperty("--free-top", `${Math.round(y0)}px`);
    live.style.setProperty("--free-bottom", `${Math.round(height - y1)}px`);
    live.style.setProperty("--free-right", `${Math.round(width - x1)}px`);
    live.toggleAttribute("data-band-short", y1 - y0 < 120); // too short to frame a body in, or to ring (phones)
    live.toggleAttribute("data-band-low", y1 - y0 < 180); // too short for the focus frame's key hint beside a body
  }
  const rect = y1 - y0 < THIN ? null : { x0: 0, x1, y0, y1 };
  const end = (document.querySelector(".ruler")?.getBoundingClientRect().top ?? h.bottom) - h.top;
  const loose = end - y0 < 80 ? null : { x0: 0, x1, y0, y1: end };
  const left = clock.getBoundingClientRect().right - h.left + pad + tokenNumber("--space-5");
  const right = buttons ? buttons.getBoundingClientRect().left - h.left - pad : x1;
  if (watcher) measured = { w: width, h: height, rect, loose, gap: loose && right - left > 80 ? { ...loose, x0: left, x1: right } : loose };
  return rect;
}

/** How far inside the band the overview and the Sun keep: --space-4, or a sixth of a thin band. */
const edge = (b: Rect) => Math.min(tokenNumber("--space-4"), (b.y1 - b.y0) / 6);
/** Where to frame the scene: the free band, or where it's too short, the space down to the ruler. Null if that is too. */
const room = (width: number, height: number) => freeBand(width, height) ?? measured?.loose ?? null;

/**
 * The band a followed body is framed in, as a vertical view shift (a fraction of the canvas height,
 * like `--scene-shift-y`) to its centre and its height in pixels. Down to the ruler if the band is too short;
 * the token, and the whole height, if that is too, or it can't be measured.
 */
function band(width: number, height: number) {
  const b = room(width, height);
  if (!b) return { shift: tokenNumber("--scene-shift-y"), height };
  return { shift: 0.5 - (b.y0 + b.y1) / 2 / height, height: b.y1 - b.y0 };
}

// The overview: seen from this direction, the system out to Neptune's orbit fits the free band.
const HOME_DIR = new THREE.Vector3(0.35, 0.82, 0.95).normalize();
const orbits = new Map<BodyId, THREE.Vector3[]>();
/** Points around a body's orbit, from now (the orbits barely change over a visit). */
function orbitOf(id: BodyId) {
  let pts = orbits.get(id);
  if (!pts) {
    const period = BODIES.find((b) => b.id === id)!.period * DAY, t0 = Date.now();
    pts = Array.from({ length: 96 }, (_, i) => new THREE.Vector3(...scenePos(id, new Date(t0 + (i / 96) * period))));
    orbits.set(id, pts);
  }
  return pts;
}
const fitCam = new THREE.PerspectiveCamera();
const pv = new THREE.Vector3();
const ORIGIN = new THREE.Vector3();
/** Where the points land on a canvas with no view shift, seen from dir × dist looking at a point (the Sun). */
function screenBox(pts: THREE.Vector3[], dist: number, fov: number, width: number, height: number, dir = HOME_DIR, target = ORIGIN): Rect {
  fitCam.fov = fov;
  fitCam.aspect = width / height;
  fitCam.updateProjectionMatrix();
  fitCam.position.copy(dir).multiplyScalar(dist).add(target);
  fitCam.lookAt(target);
  fitCam.updateMatrixWorld();
  const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const p of pts) {
    pv.copy(p).project(fitCam);
    const x = (pv.x * 0.5 + 0.5) * width, y = (-pv.y * 0.5 + 0.5) * height;
    box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
  }
  return box;
}
/** The view shift that moves the centre of box to the centre of the band. */
const centre = (box: Rect, b: Rect, width: number, height: number): Shift => ({
  x: (box.x0 + box.x1 - b.x0 - b.x1) / 2 / width,
  y: (box.y0 + box.y1 - b.y0 - b.y1) / 2 / height,
});
/** What the overview was framed round, and from how far. */
interface Home { dist: number; pts: THREE.Vector3[]; crafts?: boolean }
/**
 * The overview's distance: Neptune's orbit fits the free band, --space-4 clear of its edges, and with the
 * Spacecraft layer on, every spacecraft too (crafts), unless that leaves Mars's orbit under --space-5 across
 * (small phones, short windows): their markers would bury the Sun, so it keeps the planets' framing. Where
 * that leaves Mars's orbit under --space-7 across (phones, short landscape windows), Mercury to Mars
 * merge into one blob around the Sun, so it fits Saturn's orbit instead and Uranus and Neptune may
 * sit outside the band. Null if the band can't be measured or is too short.
 */
function overviewFit(fov: number, width: number, height: number, crafts: THREE.Vector3[]): Home | null {
  const b = room(width, height);
  if (!b) return null;
  const m = edge(b);
  if (b.x1 - b.x0 <= 2 * m) return null;
  const fit = (pts: THREE.Vector3[]): Home => {
    let lo = 1, hi = 1e4; // the box shrinks as the camera backs off: bisect for the closest fit
    for (let i = 0; i < 40; i++) {
      const mid = Math.sqrt(lo * hi), box = screenBox(pts, mid, fov, width, height);
      if (box.x1 - box.x0 <= b.x1 - b.x0 - 2 * m && box.y1 - box.y0 <= b.y1 - b.y0 - 2 * m) hi = mid;
      else lo = mid;
    }
    return { dist: hi, pts };
  };
  const mars = (h: Home) => { const b = screenBox(orbitOf("Mars"), h.dist, fov, width, height); return b.x1 - b.x0; };
  if (crafts.length) {
    const wide = fit([...orbitOf("Neptune"), ...crafts]);
    if (mars(wide) >= tokenNumber("--space-5")) return { ...wide, crafts: true };
  }
  const all = fit(orbitOf("Neptune"));
  return mars(all) >= tokenNumber("--space-7") ? all : fit(orbitOf("Saturn"));
}
/** The overview's view shift: what it was fitted to, centred in the free band. */
function overviewShift(home: Home, fov: number, width: number, height: number): Shift | null {
  const b = room(width, height);
  return b && centre(screenBox(home.pts, home.dist, fov, width, height), b, width, height);
}

/** A crossing's view: the point looked at, the direction and distance to the camera, and the view shift. */
interface Watch { target: THREE.Vector3; dir: THREE.Vector3; dist: number; shift: Shift }
/** How clear of another body the light's path stays, in the body's radii. */
const SHY = 1.4;
/** The least share of the line on screen the first half of the trip should take: less looks like a pulse that won't leave. */
const EVEN = 0.4;
/** How far over the ecliptic a crossing may be seen from, or under it: some spacecraft are far to the south. */
const WATCH_TILTS = [20, 40, 65, -25].map((d) => d * THREE.MathUtils.DEG2RAD);
/**
 * Both ends of a crossing in the free band (where it's too short, the gap beside the clock), --space-6 clear of its edges for their labels: seen from whichever
 * side shows the light's path longest, with no part of the trip end on and nothing in front of it, with
 * a lean to the planets' sunlit sides and to the side the camera is on. path is points along it, evenly spaced; half is
 * where the light is half way in time; others are the bodies that could hide it.
 */
function watchFit(ends: { at: THREE.Vector3; radius: number }[], path: THREE.Vector3[], half: THREE.Vector3, others: { at: THREE.Vector3; radius: number }[], from: THREE.Vector3, fov: number, width: number, height: number): Watch {
  const b = freeBand(width, height) ?? measured?.gap ?? { x0: 0, x1: width, y0: 0, y1: height };
  const m = Math.min(tokenNumber("--space-6"), (b.x1 - b.x0) / 5, (b.y1 - b.y0) / 5);
  const target = ends[0].at.clone().add(ends[1].at).multiplyScalar(0.5), span = ends[0].at.distanceTo(ends[1].at);
  const pts = ends.flatMap(({ at, radius }) => [0, 1, 2].flatMap((k) => [1, -1].map((s) => { const p = at.clone(); return p.setComponent(k, p.getComponent(k) + s * radius); })));
  // From far out Earth is right beside the Sun, so it's taken in too, rather than cut off at the edge.
  if (span > 4 * ends[1].at.length()) pts.push(...[1, -1].map((s) => new THREE.Vector3(0, s * BODIES[0].radius, 0)));
  const near = span / 2 + Math.max(...ends.map((e) => e.radius)) * 2, now = Math.atan2(from.x, from.z);
  let best: Watch | null = null, bestScore = Infinity;
  for (const tilt of WATCH_TILTS) for (let i = 0; i < 18; i++) {
    const theta = (i / 18) * 2 * Math.PI, dir = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - tilt, theta);
    let lo = near, hi = 2500;
    for (let j = 0; j < 16; j++) {
      const mid = Math.sqrt(lo * hi), box = screenBox(pts, mid, fov, width, height, dir, target);
      if (box.x1 - box.x0 <= b.x1 - b.x0 - 2 * m && box.y1 - box.y0 <= b.y1 - b.y0 - 2 * m) hi = mid; else lo = mid;
    }
    const box = screenBox(pts, hi, fov, width, height, dir, target);
    const at = (p: THREE.Vector3) => { pv.copy(p).project(fitCam); return new THREE.Vector2(pv.x * width, pv.y * height).multiplyScalar(0.5); };
    const [p, q, mid] = [at(ends[0].at), at(ends[1].at), at(half)], first = p.distanceTo(mid), long = first + mid.distanceTo(q);
    const rushed = Math.max(0, 1 - first / long / EVEN), turn = Math.abs(THREE.MathUtils.euclideanModulo(theta - now + Math.PI, 2 * Math.PI) - Math.PI);
    // The share of the path behind another body, as seen from there.
    const eye = fitCam.position, covers = others.map((o) => { const to = o.at.clone().sub(eye), d = to.length();
      const px = (o.radius / d / Math.tan(THREE.MathUtils.degToRad(fov / 2))) * (height / 2); // drawn larger from far off
      return { to, d, angle: Math.asin(Math.min(1, (o.radius * enlarge(px) * SHY) / d)) };
    });
    const hidden = path.filter((v) => { pv.copy(v).sub(eye); return covers.some((c) => pv.length() > c.d && pv.angleTo(c.to) < c.angle); }).length / path.length;
    const dark = ends.reduce((n, e) => n + (e.radius && e.at.lengthSq() ? 1 + dir.dot(e.at.clone().normalize()) : 0), 0) / 2; // 0 full face, 1 night side
    const score = (1 / Math.max(1, long)) * (1 + 2 * rushed) * (tilt < 0 ? 1.2 : 1) * (1 + 8 * hidden) * (1 + (0.2 * turn) / Math.PI) * (1 + 0.5 * dark);
    if (score < bestScore) { bestScore = score; best = { target, dir, dist: hi, shift: centre(box, b, width, height) }; }
  }
  return best!;
}

/** Home framing, flights to the selected body, following it through time, and the view offset. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const flyDist = useRef(Infinity);
  const lastSun = useRef<THREE.Vector3 | null>(null);
  const turn = useMemo(() => new THREE.Quaternion(), []);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const flight = useRef<Flight | null>(null);
  const following = useRef(false);
  // The view of a crossing, while one is being watched (src/state/crossing.ts).
  const watching = useRef<Watch | null>(null);
  const lastFlight = useRef(-1);

  const shift = useRef<Shift>({ x: 0, y: 0 });
  // How the overview was framed (overviewFit), null if it fell back to the tokens.
  const homeFit = useRef<Home | null>(null);
  // The spacecraft the overview was framed round, those it should be and since when, and whether the switch asked.
  const framed = useRef(""), wanted = useRef({ ids: "", offset: 0, since: 0, on: getState().layers.spacecraft, switched: false, checked: false });
  // The view of the followed spacecraft as it was last placed (craftFrame), so it can move with the craft.
  const lastCraft = useRef<CraftView | null>(null);
  // The part of its change still to come (carry): turns in radians, zoom as a logarithm.
  const pending = useRef({ theta: 0, phi: 0, zoom: 0 });
  // Where the overview put the camera, until a flight leaves it; and where the Sun's close-up did.
  const homeAt = useRef<THREE.Vector3 | null>(null), sunAt = useRef<THREE.Vector3 | null>(null);

  useEffect(() => { registry.camera = camera; }, [camera]);
  useEffect(() => unwatchAll, []);
  useEffect(() => {
    registry.controls = controls;
    return () => { registry.controls = null; };
  }, [controls]);

  // Shift the scene's center into the space the overlays leave free: a followed body into the band
  // above the clock (it eases there during the flight), the overview so its orbits are centred in it.
  const offset = (s: Shift) => {
    shift.current = s;
    if (s.x || s.y) camera.setViewOffset(size.width, size.height, s.x * size.width, s.y * size.height, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  const rest = (follow: boolean): Shift => {
    if (watching.current) return watching.current.shift;
    if (follow) return { x: shiftX(size.width), y: band(size.width, size.height).shift };
    const home = homeFit.current && overviewShift(homeFit.current, camera.fov, size.width, size.height);
    return home ?? { x: shiftX(size.width), y: tokenNumber("--scene-shift-y") };
  };
  // What the overview derives from the free band, worked out again only when the band is measured
  // again, the overview is framed again, or the canvas or fov changes.
  const derived = useRef<{ band: typeof measured; fit: typeof homeFit.current; fov: number; w: number; h: number; sunNear: number; mid: Shift; wide: Shift } | null>(null);
  const layout = () => {
    const W = size.width, H = size.height, b = room(W, H) ?? { x0: 0, x1: W, y0: 0, y1: H };
    const d = derived.current;
    if (d && measured && d.band === measured && d.fit === homeFit.current && d.fov === camera.fov && d.w === W && d.h === H) return d;
    // The overview orbits the Sun: no closer than where its whole disk, centred in the free band (down
    // to the ruler if that's too short), still fits the band's shorter side, --space-4 clear of its
    // edges (the clock's panel reaches --space-3 into the band once the Sun's glow is behind it).
    const half = Math.max(1, Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2 - edge(b)); // px
    // A sphere of radius R at distance d shows a disk of tan(asin(R / d)) / tan(fov / 2) half-heights.
    const t = (half / (H / 2)) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return (derived.current = {
      band: measured, fit: homeFit.current, fov: camera.fov, w: W, h: H,
      sunNear: Math.sqrt(1 + 1 / (t * t)),
      mid: { x: 0.5 - (b.x0 + b.x1) / 2 / W, y: 0.5 - (b.y0 + b.y1) / 2 / H },
      wide: rest(false),
    });
  };
  useEffect(() => {
    const f = flight.current;
    if (watching.current) { frameCrossing(cssMs("--dur-reveal")); return; }
    // An overview nobody has moved is framed again for the new size.
    if (!f && !following.current && homeAt.current && camera.position.distanceToSquared(homeAt.current) < 1e-6) { home(true); return; }
    if (!f && sunAt.current && camera.position.distanceToSquared(sunAt.current) < 1e-6) { home(true, undefined, true); return; }
    // A followed body nobody has zoomed (the camera still at the distance it was framed at) is framed again for
    // the new size: narrowing a desktop window to a phone's otherwise left it under the rail and the clock.
    // It eases there like a flight, from where it is, keeping the angle it's seen from. Zoomed in or out, it stays.
    const id = getState().selected;
    if (!f && following.current && controls && spotOf(id)) {
      const now = camera.position.distanceTo(controls.target), d = followDist(id);
      if (Math.abs(now - flyDist.current) < 0.01 * flyDist.current && Math.abs(d - now) > 0.01 * now) {
        flyDist.current = d;
        start(controls.target.clone(), camera.position.clone().sub(controls.target).setLength(d), true, false);
        return;
      }
    }
    if (!f) { lastCraft.current = null; offset(sunAt.current && controls ? sunShift(camera.position.distanceTo(controls.target)) : rest(following.current)); return; }
    // Mid-flight: a new flight from here, to where the new size puts it, in the time that was left.
    const left = Math.max(cssMs("--dur-reveal"), f.dur * (1 - f.k));
    if (f.follow) {
      const d = followDist(id);
      if (!Number.isFinite(d)) return;
      flyDist.current = d;
      start(f.toT, f.toP.clone().sub(f.toT).setLength(d), true, false, left);
    } else home(false, left, sunAt.current !== null);
    if (f.inbound && flight.current) Object.assign(flight.current, { inbound: true, k0: inbound.k, hurry: f.hurry });
  }, [camera, size.width, size.height]);

  /** Turns v, the camera from a followed planet, by as much as the Sun's direction there has turned since last time. Whether it did. */
  function keepLight(spot: THREE.Vector3, v: THREE.Vector3) {
    const was = lastSun.current, now = (lastSun.current = spot.clone().negate().normalize());
    if (!was || was.distanceToSquared(now) <= 1e-12) return false;
    v.applyQuaternion(turn.setFromUnitVectors(was, now));
    return true;
  }

  /** How far from a followed body the camera frames it, for the canvas as it is now. */
  function followDist(id: TargetId): number {
    if (isCraft(id)) {
      // A spacecraft is a marker of one size from anywhere, so this sets how much of the system shows past it.
      const spot = spotOf(id);
      if (!spot) return Infinity;
      // The Sun's size from its definition: from a link, the paths can be here before the bodies are.
      const r = spot.length(), sun = BODIES[0].radius;
      const past = Math.max(CRAFT_NEAR, r * CRAFT_BACK, sun / Math.sin(bandAngle(SUN_SIZE)) - r), by = passing(spot);
      return by ? THREE.MathUtils.lerp(past, followDist(by.id), by.k) : past;
    }
    const sel = registry.bodies[id];
    if (!sel) return Infinity;
    const aspect = size.width / size.height, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Portrait screens need more distance to fit the body across the width.
    // Fit the disk to the width the rail leaves free, so it never sits under the rail.
    const free = 1 - 2 * shiftX(size.width);
    const fit = Math.min(1, aspect * 1.6 * free);
    // The body's widest extent (a ringed body's rings) also stays within 80% of that free width.
    const extent = sel.radius * (LOOKS[id].ring?.[1] ?? 1);
    const across = extent / (0.8 * tan * aspect * free);
    // ...and within 80% of the band's height, so it never sits under the clock or the masthead. The height is
    // the focus frame's inside, less --space-1 (the frame sits --space-1 into a low band, and is 2 px wide), so
    // with the scene focused the brackets clear the frame instead of touching it (844 x 390).
    const frame = 2 * (2 * tokenNumber("--space-1") + 2);
    const tall = extent / (0.8 * tan * (Math.max(1, band(size.width, size.height).height - frame) / size.height));
    return Math.max((sel.radius * (sel.hasRing ? 7 : 5) + 0.5) / fit, across, tall);
  }

  /** The planet a craft is at, if any, and how far the view has swung round to its sunlit side (0 to 1). */
  function passing(spot: THREE.Vector3) {
    for (const { id, radius } of BODIES) {
      const h = id === "Sun" ? undefined : registry.bodies[id];
      const k = h ? 1 - THREE.MathUtils.smoothstep(spot.distanceTo(h.group.position), radius * LIT_BY, radius * LIT_FROM) : 0;
      if (k > 0) return { id, k };
    }
    return null;
  }

  /** The angle a share of the free band's height takes up, from the middle of the view. */
  const bandAngle = (share: number) =>
    Math.atan(((share * band(size.width, size.height).height) / (size.height / 2)) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  /** The tilt at a spacecraft (pastCraft) that puts the Sun SUN_OVER above it: the triangle of the Sun, the craft and the camera. */
  function tiltOver(spot: THREE.Vector3, dist: number) {
    const a = bandAngle(SUN_OVER);
    return a + Math.asin(Math.min(1, (dist / spot.length()) * Math.sin(a)));
  }

  /** Where a craft's view stands: the direction to the camera, and its distance. */
  function craftFrame(id: TargetId, spot: THREE.Vector3): CraftView {
    const dist = followDist(id), by = passing(spot), away = pastCraft(spot, tiltOver(spot, dist));
    if (by) away.applyAxisAngle(new THREE.Vector3(0, 1, 0), LIT_TURN * by.k);
    // Beside a planet, that can put the planet in front of the craft: turn away from it until the line of sight is clear.
    for (const { id: b, radius } of BODIES) {
      const h = b === "Sun" ? undefined : registry.bodies[b];
      if (!h) continue;
      const to = h.group.position.clone().sub(spot), gap = to.length();
      if (gap <= radius || gap > dist + radius) continue; // inside its disc the marker shows on it
      const clear = Math.asin(Math.min(1, (radius * CLEAR) / gap)), short = clear - away.angleTo(to);
      if (short <= 0) continue;
      const axis = to.clone().cross(away);
      if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0);
      away.applyAxisAngle(axis.normalize(), short * THREE.MathUtils.smoothstep(gap, radius, radius * 1.1));
    }
    return { spot: spot.clone(), dist, at: new THREE.Spherical().setFromVector3(away), over: 0 };
  }
  /**
   * Moves a craft's view with it: v, the camera from the craft, gets the change in craftFrame since last time, so
   * any turn or zoom of the visitor's stays. It eases in over CARRY, since a flyby can swing the view right round in a
   * day or two of clock time. Kept short of the poles, where it would flip over; what that held back is given back
   * with the next change. Whether v changed.
   */
  function carry(id: TargetId, spot: THREE.Vector3, v: THREE.Vector3, dt: number) {
    const was = lastCraft.current, p = pending.current;
    if (!was || !was.spot.equals(spot)) {
      const now = (lastCraft.current = craftFrame(id, spot)), round = 2 * Math.PI;
      flyDist.current = now.dist;
      if (was) {
        const turn = now.at.theta - was.at.theta;
        p.theta += turn - round * Math.round(turn / round);
        p.phi += now.at.phi - was.at.phi + was.over;
        p.zoom += Math.log(now.dist / was.dist);
      }
    }
    const left = Math.max(Math.abs(p.theta), Math.abs(p.phi), Math.abs(p.zoom));
    if (!left) return false;
    const k = motion.reduced || left < 1e-4 ? 1 : 1 - Math.exp(-dt / CARRY);
    const s = new THREE.Spherical().setFromVector3(v), phi = s.phi + p.phi * k;
    s.phi = THREE.MathUtils.clamp(phi, POLE, Math.PI - POLE);
    lastCraft.current!.over += phi - s.phi;
    s.theta += p.theta * k;
    s.radius *= Math.exp(p.zoom * k);
    v.setFromSpherical(s);
    p.theta *= 1 - k; p.phi *= 1 - k; p.zoom *= 1 - k;
    return true;
  }

  function start(toT: THREE.Vector3, away: THREE.Vector3, follow: boolean, instant: boolean, dur = cssMs("--dur-flight", 2600), to?: Shift) {
    if (!controls) return;
    following.current = follow;
    lastSun.current = null;
    lastCraft.current = null;
    pending.current = { theta: 0, phi: 0, zoom: 0 };
    homeAt.current = sunAt.current = null;
    const toP = toT.clone().add(away);
    to ??= rest(follow);
    if (instant || motion.reduced) {
      controls.target.copy(toT);
      camera.position.copy(toP);
      offset(to);
      flight.current = null;
      return;
    }
    const fromT = controls.target.clone(), from = camera.position.clone().sub(fromT);
    flight.current = {
      k: 0, last: performance.now(), dur, rate: 1, hurry: false, inbound: false, k0: 0, dive: null, fromT, toT, toP, follow, start: from,
      zoom: zoomPath(from.length(), away.length(), fromT.distanceTo(toT)), turn: turnPath(from, away),
      from: { ...shift.current }, to,
    };
  }

  /** Ends the flight now, where it was going (a view step mid-flight, or motion switched off). */
  function land() {
    const f = flight.current;
    if (!f || !controls) return;
    const spot = spotOf(getState().selected);
    controls.target.copy(f.follow && spot ? spot : f.toT);
    camera.position.copy(f.toP);
    offset(f.to);
    flight.current = null;
    camera.lookAt(controls.target);
    if (f.inbound) { inbound.k = 1; settle(); }
  }
  useEffect(() => {
    registry.endFlight = land;
    return () => { registry.endFlight = () => {}; };
  });

  /** Closing in on the Sun, it eases from where the overview puts it (its orbits centred in the band) to the band's centre, where the zoom limit is measured. */
  function sunShift(dist: number): Shift {
    const { mid, wide, sunNear } = layout(), k = THREE.MathUtils.smoothstep(dist, BODIES[0].radius * sunNear, (homeFit.current?.dist ?? Infinity) * 0.5);
    return { x: THREE.MathUtils.lerp(mid.x, wide.x, k), y: THREE.MathUtils.lerp(mid.y, wide.y, k) };
  }

  /**
   * The overview: the whole system in the free band; the --scene-frame token if the band is too short. Or, from the
   * same side, the Sun close up: SUN_BACK times as far as its zoom limit.
   */
  function home(instant: boolean, dur?: number, sun = false) {
    const flying = CRAFT_IDS.filter((id) => registry.crafts[id].flying), crafts = flying.map((id) => registry.crafts[id].position.clone());
    framed.current = flying.join();
    wanted.current.switched = false;
    const fit = overviewFit(camera.fov, size.width, size.height, crafts);
    let dist = fit?.dist;
    if (!dist) {
      const R = tokenNumber("--scene-frame", 25);
      dist = (R / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(camera.aspect, 1.25))) * 1.05;
    }
    homeFit.current = fit;
    if (controls) controls.maxDistance = Math.max(600, dist * 1.5);
    if (sun) {
      const near = BODIES[0].radius * layout().sunNear * SUN_BACK, at = HOME_DIR.clone().multiplyScalar(near);
      // The controls would hold it to the last size's limit before the next frame sets this one's.
      if (controls) controls.minDistance = Math.min(controls.minDistance, near);
      start(new THREE.Vector3(), at, false, instant, dur, sunShift(near));
      sunAt.current = at.clone();
      return;
    }
    start(new THREE.Vector3(), HOME_DIR.clone().multiplyScalar(dist), false, instant, dur);
    homeAt.current = HOME_DIR.clone().multiplyScalar(dist);
  }

  /** Both ends of the crossing in view, for as long as it's watched. */
  function frameCrossing(dur?: number) {
    const id = getState().crossing?.id, from = id && spotOf(sourceOf(id)), earth = spotOf("Earth");
    if (!controls || !id || !from || !earth) return;
    const ends = [sourceOf(id), "Earth" as const].map((e) => ({ at: spotOf(e)!.clone(), radius: isCraft(e) ? 0 : BODIES.find((b) => b.id === e)!.radius * 1.5 }));
    const t = displayTime(), s = stream(id, t), half = s ? new THREE.Vector3(...s.at(t.getTime() - s.sec * 500)) : from.clone();
    const path: THREE.Vector3[] = [];
    if (s) {
      const pts = lineTimes(s, t, 64).map((left) => new THREE.Vector3(...s.at(left))), step = span(s, t.getTime()) / 40;
      for (let i = 1; i < pts.length; i++) for (let n = Math.ceil(pts[i].distanceTo(pts[i - 1]) / step), j = 0; j < n; j++) path.push(pts[i - 1].clone().lerp(pts[i], j / n));
    }
    const others = BODIES.filter((b) => b.id !== sourceOf(id) && b.id !== "Earth").map((b) => ({ at: spotOf(b.id) ?? new THREE.Vector3(), radius: b.radius }));
    const w = (watching.current = watchFit(ends, path, half, others, camera.position.clone().sub(controls.target), camera.fov, size.width, size.height));
    controls.maxDistance = Math.max(600, w.dist * 1.5);
    start(w.target.clone(), w.dir.clone().multiplyScalar(w.dist), false, false, dur);
  }

  /** Whether the clock has carried a spacecraft the overview took in out of the free band. */
  function strayed() {
    const b = homeFit.current?.crafts && room(size.width, size.height);
    return !!b && CRAFT_IDS.some((id) => {
      if (!registry.crafts[id].flying) return false;
      pv.copy(registry.crafts[id].position).project(camera);
      const x = (pv.x * 0.5 + 0.5) * size.width, y = (-pv.y * 0.5 + 0.5) * size.height;
      return x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1;
    });
  }

  /** The first arrival (docs/DESIGN.md Motion): from among the stars, level with the orbits, up and in to the overview. */
  function flyIn() {
    if (!controls) return;
    const s = new THREE.Spherical().setFromVector3(HOME_DIR);
    controls.target.set(0, 0, 0);
    camera.position.setFromSphericalCoords(DEEP, Math.PI / 2 - DEEP_TILT, s.theta - DEEP_TURN);
    offset({ x: 0, y: 0 }); // the Sun in the middle of the screen, behind the loading screen's clock
    home(false, cssMs("--dur-arrival", 7600));
    if (flight.current) {
      const dist = homeAt.current!.length();
      Object.assign(flight.current, { inbound: true, dive: divePath(DEEP, dist * DIVE_TO, dist) });
    }
    else { inbound.k = 1; settle(); }
  }
  // Any click, touch, key or wheel hurries the flight in along; it still eases to its end.
  useEffect(() => {
    const hurry = () => { if (flight.current?.inbound) flight.current.hurry = true; };
    const on = ["pointerdown", "keydown", "wheel"] as const;
    on.forEach((e) => addEventListener(e, hurry, { passive: true }));
    return () => on.forEach((e) => removeEventListener(e, hurry));
  }, []);

  useFrame((_, delta) => {
    if (!controls) return;
    const frame = Math.min(delta * 1000, 100);
    // Under reduced motion a view step lands at once, and a flight that was under way becomes a cut.
    controls.enableDamping = !motion.reduced;
    if (motion.reduced) land();
    freeBand(size.width, size.height); // keeps the focus frame's edges current (cached between layout changes)
    const s = getState();
    const sel = isCraft(s.selected) ? undefined : registry.bodies[s.selected], spot = spotOf(s.selected);
    // Wait until the body is on its orbit: the arrival direction depends on where the Sun is from it. A
    // spacecraft's flight waits for its path, and for the clock to reach a day it's on it.
    const placed = spot && (s.selected === "Sun" || spot.lengthSq() > 0);
    // The overview follows what's flying: the switch, the paths arriving, or the clock passing a launch.
    const want = wanted.current, ids = CRAFT_IDS.filter((id) => registry.crafts[id].flying).join();
    if (s.layers.spacecraft !== want.on) { want.on = !want.on; want.switched = true; }
    if (ids !== want.ids || s.offsetMs !== want.offset) { want.ids = ids; want.offset = s.offsetMs; want.since = performance.now(); want.checked = false; }
    // The switch changed nothing (none are flying): it isn't a reason to take the view back later.
    if (want.switched && ids === framed.current && (!want.on || s.crafts === "ready")) want.switched = false;
    // OrbitControls aimed the camera earlier this frame; anything below that moves it re-aims at the end.
    let moved = false;
    if (s.crossing && !watching.current && inbound.k >= 1) { moved = true; frameCrossing(); }
    // It's over: back to the selected body, or the overview, as the clock goes back.
    else if (!s.crossing && watching.current) {
      watching.current = null;
      lastFlight.current = BACK;
      // A spacecraft the clock has just been taken off the path of: the overview until it returns, as below.
      if (isCraft(s.selected) && !spot) following.current = true;
    }
    if (watching.current) want.switched = false;
    else if (s.flight.id !== lastFlight.current && (placed || (s.flight.home && s.flight.id > 0))) {
      moved = true;
      const first = lastFlight.current === -1, instant = s.flight.instant && lastFlight.current !== BACK;
      lastFlight.current = s.flight.id;
      measured = null; // a phone's rail has just grown or shrunk with the body, before the observer says so
      // First load goes home, unless a ?body= link asked for a body (instant flight). Flight 0 is the
      // page's own opening view: a body picked before the scene was ready is a later flight, so it's flown to.
      if (s.flight.home) home(first || instant);
      else if (s.selected === "Sun") home(instant, undefined, true);
      else if (spot) {
        const dist = followDist(s.selected);
        const dir = sel ? arrival(spot, camera.position.clone().sub(controls.target).normalize(), sel.hasRing ? sel.pole : null) : new THREE.Vector3().setFromSpherical(craftFrame(s.selected, spot).at);
        flyDist.current = dist;
        start(spot.clone(), dir.multiplyScalar(dist), true, instant);
        if (!sel) lastCraft.current = craftFrame(s.selected, spot);
      }
    }
    // A link to a spacecraft whose path isn't here yet, or whose time isn't: the overview until then.
    else if (lastFlight.current === -1 && !homeAt.current && isCraft(s.selected)) { moved = true; home(true); }
    // A spacecraft picked for a day it isn't flying: nothing to follow, so the overview until the clock gets there.
    else if (s.flight.id !== lastFlight.current && !spot && s.crafts !== "loading" && (following.current || sunAt.current)) { moved = true; home(false); }
    // Someone following a spacecraft the clock has just taken off its path: the same, and back to it when it returns.
    else if (following.current && isCraft(s.selected) && !spot && s.crafts === "ready") { moved = true; home(false); lastFlight.current = BACK; }
    // Someone at a planet or the Sun stays there, whatever the switch does.
    else if (following.current || sunAt.current) want.switched = false;
    // The overview draws back to take in every spacecraft that's flying, or closes in again: at the switch, and if
    // nobody has moved it, as the clock passes a launch or carries one out of view (once it settles: a glide can pass
    // several). Behind the loading screen it's a cut, and the flight in goes to the new framing; one that's under way
    // is left to land first.
    else if ((homeFit.current || homeAt.current) && (ids !== framed.current || !want.checked) && inbound.k >= 1 && wayIn().phase !== "arriving") {
      const still = homeAt.current && (flight.current || camera.position.distanceToSquared(homeAt.current) < 1e-6);
      const settled = motion.reduced || performance.now() - want.since > SETTLED;
      if (settled && !flight.current) want.checked = true;
      if ((want.switched && ids !== framed.current) || (still && settled && (ids !== framed.current || (!flight.current && strayed())))) { moved = true; home(wayIn().phase === "loading"); }
    }
    if (wayIn().phase === "arriving" && inbound.k === 0 && !flight.current) flyIn();
    // A body picked near the end of the flight in replaces it: what it was drawing still finishes.
    if (inbound.k < 1 && !flight.current?.inbound) {
      inbound.k = Math.min(1, inbound.k + 0.02);
      if (wayIn().phase === "arriving") settle();
    }
    // Closest zoom: where the loaded map still gives a texel per pixel (never inside the air, never past the fly-in distance).
    // A crossing is seen round its middle, which can be beside the Sun, or in it: stay outside.
    if (watching.current) { const sun = BODIES[0].radius * 1.15, off = watching.current.target.length(); controls.minDistance = off < 3 * sun ? off + sun : 1.2; }
    else if (following.current && !sel) controls.minDistance = 1.2;
    else if (following.current && sel) {
      const sharp = sharpDistance(sel.texWidth, size.height * gl.getPixelRatio(), camera.fov) * sel.radius;
      controls.minDistance = Math.max(sel.radius * 1.15, Math.min(sharp, flyDist.current));
    } else {
      const sun = registry.bodies.Sun;
      exposure.sunNear = layout().sunNear;
      controls.minDistance = sun ? sun.radius * exposure.sunNear : 1.2;
      if (sun && !flight.current && homeFit.current) {
        const to = sunShift(camera.position.distanceTo(controls.target));
        if (Math.abs(to.x - shift.current.x) + Math.abs(to.y - shift.current.y) > 1e-5) offset(to);
      }
    }

    const f = flight.current;
    if (f) {
      moved = true;
      const now = performance.now(), dt = Math.min(now - f.last, 100);
      f.last = now;
      if (f.hurry) f.rate += (HURRY - f.rate) * Math.min(1, dt / 200);
      f.k = Math.min(1, f.k + (dt * f.rate) / f.dur);
      // A craft's view changes as the clock moves, so its flight is steered to where that puts it now.
      if (f.follow && spot && !sel) {
        const away = f.toP.clone().sub(f.toT);
        if (carry(s.selected, spot, away, frame)) { f.zoom = zoomPath(f.start.length(), away.length(), f.fromT.distanceTo(spot)); f.turn = turnPath(f.start, away, f.turn); }
        f.toT.copy(spot);
        f.toP.copy(spot).add(away);
      }
      // A planet's, too, if the clock is gliding: it arrives at the same angle to the Sun as it set out for.
      if (f.follow && spot && sel) {
        const away = f.toP.clone().sub(f.toT);
        if (keepLight(spot, away)) f.turn = turnPath(f.start, away, f.turn);
        f.toT.copy(spot);
        f.toP.copy(spot).add(away);
      }
      const e = f.inbound ? drift(f.k) : easeInOut(f.k), [along, direct] = f.zoom(e), dist = f.dive ? f.dive(f.k) : direct;
      controls.target.lerpVectors(f.fromT, f.follow && spot ? spot : f.toT, along);
      f.turn(e, dist, camera.position).add(controls.target);
      if (f.from.x !== f.to.x || f.from.y !== f.to.y) offset({ x: THREE.MathUtils.lerp(f.from.x, f.to.x, e), y: THREE.MathUtils.lerp(f.from.y, f.to.y, e) });
      if (f.inbound) {
        inbound.k = f.k0 + (1 - f.k0) * f.k;
        if (inbound.k >= UI_AT && wayIn().phase === "arriving") settle();
      }
      if (f.k >= 1) flight.current = null;
    } else if (following.current && spot) {
      moved = true;
      // Keep the selected body centered while time moves.
      const delta = spot.clone().sub(controls.target);
      controls.target.add(delta);
      camera.position.add(delta);
      if (!sel) {
        // A spacecraft's distance from the Sun changes a lot (Parker), or its height over the planets (Voyager): the
        // view is worked out again as it moves, keeping any turn or zoom of the visitor's.
        const away = camera.position.clone().sub(controls.target);
        if (carry(s.selected, spot, away, frame)) camera.position.copy(controls.target).add(away);
      }
      else {
        // ...and keep the view's angle to the Sun, so scrubbing the ruler shows seasons and
        // spin under the same light instead of swinging to the night side.
        const away = camera.position.clone().sub(controls.target);
        if (keepLight(spot, away)) camera.position.copy(controls.target).add(away);
      }
    }
    registry.framed = following.current && sel ? flyDist.current : 0;
    if (moved) camera.lookAt(controls.target);
  }, -1);
  return null;
}
