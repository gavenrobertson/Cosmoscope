import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { cssMs } from "../lib/duration";
import { tokenNumber } from "../lib/oklch";
import { getState, subscribe, useStore } from "../state/store";
import { easeInOut } from "../scene/flight";
import { motion, useMotion } from "../scene/motion";
import { registry } from "../scene/registry";
import { rover } from "./Follow";
import { heightAt, hidden, onGround, type Ground } from "./ground";
import { theRover } from "./rovers";
import { goToSol } from "./time";

/** Where the view opens: this far from the rover and a mile or so up, looking back along the route (from its bearing in rovers.ts). */
const OPEN = { dist: 4, tilt: 18 };
/** Where the way in begins: as far off as the whole route takes, steeply down on it, this many degrees round from OPEN. */
const OVER = { tilt: 68, round: -65 };
/** How fast the way in goes once the visitor wants to be there. */
const HURRY = 3;
/** The least tilt, in degrees over the ground: nearly level by the rover, a map's view of the whole route from far off. */
const LEAST = { near: 7, far: 42 };
/** No closer: a pixel of the ground picture is 6 m, and nearer than this it's a blur. */
export const NEAREST = 2.2;
/** The camera keeps this far over the ground, in km. */
const CLEAR = 0.12;

/** The squares and the rover's brackets, in px (mars.css). */
const SQUARE = 8, BRACKET = 28;

/** Marks on the ground that the scene keeps in place: the rover's square and brackets, and the labels. */
export const marks: { rover: HTMLElement | null; bracket: HTMLElement | null; name: HTMLElement | null; landing: HTMLElement | null; site: HTMLElement | null } =
  { rover: null, bracket: null, name: null, landing: null, site: null };

// The labels' sizes, whole and without their value: measured once (the type is monospaced, so any digit will do), and
// again when the page's layout or fonts change.
const sizes = new Map<string, [w: number, short: number, h: number]>();
function sizeOf(label: HTMLElement) {
  const text = (label.textContent ?? "").replace(/\d/g, "0");
  let s = sizes.get(text);
  if (!s) {
    const short = label.classList.contains("is-short");
    label.classList.remove("is-short");
    const w = label.offsetWidth, h = label.offsetHeight;
    label.classList.add("is-short");
    s = [w, label.offsetWidth, h];
    label.classList.toggle("is-short", short);
    sizes.set(text, s);
  }
  return s;
}

interface Box { x0: number; x1: number; y0: number; y1: number }
/** The band the rover is framed in. far: how far down it goes when the whole route is framed. right and end: the rail (or an open sheet) and the ruler; blocks: the clock and the View buttons. Labels keep off all of them. */
interface Free extends Box { far: number; blocks: Box[]; right: number; end: number }
/** What the panels leave open, in canvas pixels; the focus ring outlines it (scene.css). */
export function freeBand(width: number, height: number): Free {
  const phone = width < 768, pad = tokenNumber("--space-3"), host = registry.canvasHost, page = host?.getBoundingClientRect();
  const box = (sel: string, by = 0) => {
    const q = document.querySelector(sel)?.getBoundingClientRect(), left = page?.left ?? 0, top = page?.top ?? 0;
    return q && { x0: q.left - left - by, x1: q.right - left + by, y0: q.top - top - by, y1: q.bottom - top + by };
  };
  const rail = box(".rail"), head = box(".masthead"), clock = box(".clock", 2 * pad), buttons = box(".view-controls", pad), ruler = box(".ruler-wrap");
  const top = phone ? (rail?.y1 ?? 0) + pad : head?.y1 ?? 0, end = ruler?.y0 ?? height, x1 = !phone && rail ? rail.x0 - pad : width;
  // Over the clock (and the View buttons, on phones), or beside it, down to the ruler: whichever leaves the rover the
  // more room across and down.
  const low = Math.min(end, clock?.y0 ?? end, phone ? buttons?.y0 ?? end : end);
  const over = { x0: 0, x1, y0: top, y1: low }, beside = { x0: clock?.x1 ?? 0, x1: phone ? buttons?.x0 ?? x1 : x1, y0: top, y1: end };
  const whole = { ...over, y1: end }; // where the rover, in the middle, is well clear of the clock
  const room = (q: Box) => Math.min(q.x1 - q.x0, 1.5 * (q.y1 - q.y0));
  const best = room(beside) > room(over) ? beside : over;
  const live = host?.closest<HTMLElement>(".live");
  if (live) {
    // Where the message goes while there's no ground (mars.css).
    live.style.setProperty("--band", `${Math.round(best.y0)}px ${Math.round(width - best.x1)}px ${Math.round(height - best.y1)}px ${Math.round(best.x0)}px`);
    live.style.setProperty("--free-top", `${Math.round(top)}px`);
    live.style.setProperty("--free-bottom", `${Math.round(height - low)}px`);
    live.style.setProperty("--free-right", `${Math.round(width - x1)}px`);
    live.toggleAttribute("data-band-short", low - top < 120);
    live.toggleAttribute("data-band-low", (phone ? low : end) - top < 180);
  }
  const band = !phone && x1 / 2 > (clock?.x1 ?? 0) + tokenNumber("--space-6") ? whole : best;
  // From 768 px up an open sheet reaches further left than the rail. The view stays where it is; only the labels give way.
  const right = !phone && getState().sheet !== null ? Math.min(x1, width - tokenNumber("--sheet-w")) : x1;
  return { ...band, far: band === whole ? low : band.y1, blocks: [clock, buttons].filter((q) => q !== undefined), right, end };
}

const p = new THREE.Vector3(), aim = new THREE.Vector3(), round = new THREE.Spherical();
const show = (el: HTMLElement | null, on: boolean) => { if (el) el.style.visibility = on ? "visible" : "hidden"; };

/** The sol the rover drove the stretch of route under a point on screen, within reach px, or null: the nearest one the ground doesn't hide. */
function pick(ground: Ground, camera: THREE.Camera, x: number, y: number, W: number, H: number, reach: number) {
  const { at, sol } = ground.track, near: [d: number, i: number][] = [];
  for (let i = 0; i < sol.length; i++) {
    p.fromArray(at, 3 * i).project(camera);
    const d = Math.hypot((p.x * 0.5 + 0.5) * W - x, (-p.y * 0.5 + 0.5) * H - y);
    if (p.z < 1 && d < reach) near.push([d, i]);
  }
  near.sort((a, b) => a[0] - b[0]);
  for (const [, i] of near.slice(0, 40)) if (!hidden(ground, camera.position, aim.fromArray(at, 3 * i))) return sol[i];
  return null;
}

/** Comes down from over the route to beside the rover, then looks at it from close by, and at the whole route from far off; keeps over the ground; places the labels. */
export function MarsRig({ ground }: { ground: Ground }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const gl = useThree((s) => s.gl), size = useThree((s) => s.size), invalidate = useThree((s) => s.invalidate);
  const still = useMotion() !== "on", sheet = useStore((s) => s.sheet !== null);
  const { middle, reach } = useMemo(() => {
    const box = new THREE.Box3();
    for (const s of ground.stops) box.expandByPoint(s.at);
    const c = box.getCenter(new THREE.Vector3());
    return { middle: onGround(ground, c.x, c.z), reach: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 };
  }, [ground]);
  const free = useRef<Free>({ x0: 0, x1: 0, y0: 0, y1: 0, far: 0, blocks: [], right: 0, end: 0 });
  const opened = useRef(false);
  /** The way in, 0 to 1 in time; null once it has landed. */
  const arriving = useRef<{ k: number; last: number; rate: number; hurry: boolean; dist: number } | null>(null);

  useEffect(() => {
    registry.controls = controls;
    registry.camera = camera;
    // A view step on the way in: it ends there and then, so the step isn't lost.
    const end = registry.endFlight;
    registry.endFlight = () => { if (arriving.current) { arriving.current = null; open(); } };
    return () => { registry.controls = null; registry.camera = null; registry.endFlight = end; };
  }, [camera, controls]);
  // A tap on the route goes to the sol the rover drove there.
  useEffect(() => {
    const el = gl.domElement;
    let from: { x: number; y: number } | null = null, frame = 0;
    const near = (e: PointerEvent) => { const q = el.getBoundingClientRect(); return pick(ground, camera, e.clientX - q.left, e.clientY - q.top, q.width, q.height, e.pointerType === "mouse" ? 10 : 20); };
    // On the way in a drag, a tap or the wheel only hurries it along.
    const hurry = () => { if (arriving.current) arriving.current.hurry = true; };
    const down = (e: PointerEvent) => { hurry(); from = !arriving.current && e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null; };
    const up = (e: PointerEvent) => {
      if (!from || !e.isPrimary || Math.hypot(e.clientX - from.x, e.clientY - from.y) >= 6) return;
      const sol = near(e);
      if (sol !== null) goToSol(sol);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.buttons || frame) return;
      frame = requestAnimationFrame(() => { frame = 0; el.style.cursor = near(e) === null ? "" : "pointer"; });
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("wheel", hurry, { passive: true });
    el.addEventListener("pointerup", up);
    el.addEventListener("pointermove", over);
    return () => { cancelAnimationFrame(frame); el.removeEventListener("pointerdown", down); el.removeEventListener("wheel", hurry); el.removeEventListener("pointerup", up); el.removeEventListener("pointermove", over); };
  }, [gl, camera, ground]);
  useEffect(() => {
    if (!controls) return;
    controls.enableDamping = !still;
    if (still) registry.endFlight();
  }, [controls, still]);
  useEffect(() => subscribe(() => invalidate()), [invalidate]);

  // Opens at the rover, and measures the panels again when they or the window change size.
  useEffect(() => {
    if (!controls) return;
    const fit = () => {
      sizes.clear();
      const b = (free.current = freeBand(size.width, size.height));
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (Math.min(b.x1 - b.x0, b.far - b.y0) / size.height);
      controls.maxDistance = THREE.MathUtils.clamp(reach / Math.max(half, 0.01), 18, 50);
      invalidate();
    };
    fit();
    if (!opened.current) {
      opened.current = true;
      if (motion.reduced) open();
      else {
        controls.enabled = false;
        arriving.current = { k: 0, last: 0, rate: 1, hurry: false, dist: controls.maxDistance };
      }
    }
    const ro = new ResizeObserver(fit);
    for (const el of document.querySelectorAll(".rail, .clock")) ro.observe(el);
    let gone = false;
    document.fonts?.ready.then(() => { if (!gone) fit(); });
    return () => { gone = true; ro.disconnect(); };
  }, [camera, controls, ground, reach, size.width, size.height, sheet, invalidate]);

  /** Beside the rover, as the view opens. */
  function open() {
    if (!controls) return;
    controls.target.copy(rover.at);
    stand(1, OPEN.dist);
    controls.enabled = true;
    controls.update();
    invalidate();
  }
  /** Puts the camera this far from what it looks at, and this much of the way down from over the route (OVER) to beside the rover (OPEN). */
  function stand(e: number, dist: number) {
    const tilt = THREE.MathUtils.lerp(OVER.tilt, OPEN.tilt, e), from = theRover().from + OVER.round * (1 - e);
    camera.position.setFromSphericalCoords(dist, THREE.MathUtils.degToRad(90 - tilt), THREE.MathUtils.degToRad(180 - from)).add(controls!.target);
    camera.lookAt(controls!.target);
  }

  useFrame(() => {
    if (!controls) return;
    const a = arriving.current;
    if (a) {
      // Its own clock: a slow frame (the first one sends the whole ground to the graphics chip) moves it on by a tenth of a second at most.
      const now = performance.now(), dt = a.last ? Math.min(now - a.last, 100) : 0;
      a.last = now;
      if (a.hurry) a.rate += (HURRY - a.rate) * Math.min(1, dt / 200);
      a.k = Math.min(1, a.k + (dt * a.rate) / cssMs("--dur-flight", 2600));
      const e = easeInOut(a.k);
      stand(e, a.dist * (OPEN.dist / a.dist) ** e);
      if (a.k >= 1) { arriving.current = null; controls.enabled = true; }
      invalidate();
    }
    const dist = camera.position.distanceTo(controls.target), out = THREE.MathUtils.smoothstep(dist, OPEN.dist * 1.5, controls.maxDistance * 0.9);
    // Further off, the middle of the route takes the rover's place; the camera moves along with it.
    aim.lerpVectors(rover.at, middle, out);
    controls.maxPolarAngle = THREE.MathUtils.degToRad(90 - THREE.MathUtils.lerp(LEAST.near, LEAST.far, out));
    p.copy(aim).sub(controls.target);
    controls.target.add(p);
    camera.position.add(p);
    // The controls keep to that tilt from their next move on; a quick zoom out has already gone past it.
    round.setFromVector3(p.subVectors(camera.position, controls.target));
    if (round.phi > controls.maxPolarAngle) {
      round.phi = controls.maxPolarAngle;
      camera.position.setFromSpherical(round).add(controls.target);
    }
    // Over the hills, not through them. Past the map's edge the edge's own height counts, or a turn there would look
    // at Mount Sharp from inside.
    const low = heightAt(ground, camera.position.x, camera.position.z) + CLEAR;
    if (camera.position.y < low) camera.position.y = low;
    camera.lookAt(controls.target);
    // The rover a little under the middle of what the panels leave, with its route beyond it.
    const { x0, x1, y0 } = free.current, y1 = THREE.MathUtils.lerp(free.current.y1, free.current.far, out), W = size.width, H = size.height;
    const sx = Math.round(W / 2 - (x0 + x1) / 2), sy = Math.round(H / 2 - (y0 + (y1 - y0) * THREE.MathUtils.lerp(0.6, 0.5, out)));
    if (!camera.view || camera.view.offsetX !== sx || camera.view.offsetY !== sy || camera.view.fullWidth !== W || camera.view.fullHeight !== H) camera.setViewOffset(W, H, sx, sy, W, H);
    camera.updateMatrixWorld();
    place(W, H);
  });

  function place(W: number, H: number) {
    // Labels and marks may use all the panels leave, not just the band the rover is framed in.
    const { blocks, y0, right, end } = free.current;
    /** Puts a mark and its label at a place; the label goes up and right of it, or left where a panel is in the way, without its value where neither fits (phones). */
    const put = (at: THREE.Vector3, mark: HTMLElement | null, half: number, label: HTMLElement | null, always: boolean) => {
      p.copy(at).project(camera);
      const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H;
      const on = p.z < 1 && x > 4 && x < right - 4 && y > y0 + 4 && y < end - 4 && (always || !hidden(ground, camera.position, at));
      show(mark, on);
      if (mark && on) mark.style.transform = `translate(${x - half}px, ${y - half}px)`;
      if (!label) return null;
      const [whole, part, h] = sizeOf(label), ly = y - 18 - h;
      const fits = (short: boolean, left: boolean) => {
        const w = short ? part : whole, x0 = left ? x - 18 - w : x + 18;
        return x0 >= 16 && x0 + w <= right - 16 && ly >= y0 + 8 && !blocks.some((b) => x0 < b.x1 && x0 + w > b.x0 && ly < b.y1 && ly + h > b.y0) ? { short, left, x0, w } : null;
      };
      const spot = on ? fits(false, false) ?? fits(false, true) ?? fits(true, false) ?? fits(true, true) : null;
      show(label, spot !== null);
      if (!spot) return null;
      label.classList.toggle("is-short", spot.short);
      label.classList.toggle("is-left", spot.left);
      label.style.transform = `translate(${Math.round(spot.x0)}px, ${Math.round(ly)}px)`;
      return { x0: spot.x0 - 8, x1: spot.x0 + spot.w + 8, y0: ly - 4, y1: ly + h + 4 };
    };
    const r = put(rover.at, marks.rover, SQUARE / 2, marks.name, true);
    put(rover.at, marks.bracket, BRACKET / 2, null, true);
    const l = put(ground.stops[0].at, marks.site, SQUARE / 2, marks.landing, false);
    if (r && l && r.x0 < l.x1 && l.x0 < r.x1 && r.y0 < l.y1 && l.y0 < r.y1) show(marks.landing, false);
  }
  return null;
}
