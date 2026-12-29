import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { tokenNumber } from "../lib/oklch";
import { subscribe } from "../state/store";
import { useMotion } from "../scene/motion";
import { registry } from "../scene/registry";
import { heightAt, hidden, onGround, type Ground } from "./ground";

/** Where the view opens: this far from the rover, west-south-west of it and a mile or so up, looking back along the route. */
const OPEN = { dist: 4, tilt: 18, from: 246 };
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

// The labels' sizes, whole and without their value: measured once, and again when the page's layout or fonts change.
const sizes = new Map<string, [w: number, short: number, h: number]>();
function sizeOf(label: HTMLElement) {
  const text = label.textContent ?? "";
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

/** by: the View buttons' box, which labels keep off. */
interface Free { x1: number; y0: number; y1: number; by: { x: number; y: number } }
/** What the panels leave open, in canvas pixels; the focus ring outlines it (scene.css). */
function freeBand(width: number, height: number): Free {
  const phone = width < 768, pad = tokenNumber("--space-3"), host = registry.canvasHost;
  const top = host?.getBoundingClientRect().top ?? 0, rail = document.querySelector(".rail")?.getBoundingClientRect(), head = document.querySelector(".masthead")?.getBoundingClientRect();
  const buttons = document.querySelector(".view-controls")?.getBoundingClientRect();
  const by = buttons ? { x: buttons.left - pad, y: buttons.top - pad - top } : { x: width, y: height };
  const b = { by, x1: !phone && rail ? rail.left - pad : width, y0: (phone ? (rail?.bottom ?? 0) + pad : head?.bottom ?? 0) - top, y1: height };
  const live = host?.closest<HTMLElement>(".live");
  if (live) {
    live.style.setProperty("--free-top", `${Math.round(b.y0)}px`);
    live.style.setProperty("--free-bottom", "0px");
    live.style.setProperty("--free-right", `${Math.round(width - b.x1)}px`);
    live.toggleAttribute("data-band-short", b.y1 - b.y0 < 120);
    live.toggleAttribute("data-band-low", b.y1 - b.y0 < 180);
  }
  return b;
}

const p = new THREE.Vector3(), aim = new THREE.Vector3();
const show = (el: HTMLElement | null, on: boolean) => { if (el) el.style.visibility = on ? "visible" : "hidden"; };

/** Looks at the rover from close by, and at the whole route from far off; keeps over the ground; places the labels. */
export function MarsRig({ ground }: { ground: Ground }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const size = useThree((s) => s.size), invalidate = useThree((s) => s.invalidate);
  const still = useMotion() !== "on";
  const { rover, middle, reach } = useMemo(() => {
    const box = new THREE.Box3();
    for (const s of ground.stops) box.expandByPoint(s.at);
    const c = box.getCenter(new THREE.Vector3());
    return { rover: ground.stops[ground.stops.length - 1].at, middle: onGround(ground, c.x, c.z), reach: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 };
  }, [ground]);
  const free = useRef<Free>({ x1: 0, y0: 0, y1: 0, by: { x: 0, y: 0 } });
  const opened = useRef(false);

  useEffect(() => {
    registry.controls = controls;
    registry.camera = camera;
    return () => { registry.controls = null; registry.camera = null; };
  }, [camera, controls]);
  useEffect(() => { if (controls) controls.enableDamping = !still; }, [controls, still]);
  useEffect(() => subscribe(() => invalidate()), [invalidate]);

  // Opens at the rover, and measures the panels again when they or the window change size.
  useEffect(() => {
    if (!controls) return;
    const fit = () => {
      sizes.clear();
      const b = (free.current = freeBand(size.width, size.height));
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (Math.min(b.x1, b.y1 - b.y0) / size.height);
      controls.maxDistance = THREE.MathUtils.clamp(reach / Math.max(half, 0.01), 18, 50);
      invalidate();
    };
    fit();
    if (!opened.current) {
      opened.current = true;
      controls.target.copy(rover);
      camera.position.setFromSphericalCoords(OPEN.dist, THREE.MathUtils.degToRad(90 - OPEN.tilt), THREE.MathUtils.degToRad(180 - OPEN.from)).add(rover);
      camera.lookAt(rover);
      controls.update();
    }
    const ro = new ResizeObserver(fit), rail = document.querySelector(".rail");
    if (rail) ro.observe(rail);
    let gone = false;
    document.fonts?.ready.then(() => { if (!gone) fit(); });
    return () => { gone = true; ro.disconnect(); };
  }, [camera, controls, ground, rover, reach, size.width, size.height, invalidate]);

  useFrame(() => {
    if (!controls) return;
    const dist = camera.position.distanceTo(controls.target), out = THREE.MathUtils.smoothstep(dist, OPEN.dist * 1.5, controls.maxDistance * 0.9);
    // Further off, the middle of the route takes the rover's place; the camera moves along with it.
    aim.lerpVectors(rover, middle, out);
    controls.maxPolarAngle = THREE.MathUtils.degToRad(90 - THREE.MathUtils.lerp(LEAST.near, LEAST.far, out));
    p.copy(aim).sub(controls.target);
    controls.target.add(p);
    camera.position.add(p);
    // Over the hills, not through them.
    const { x, z } = camera.position;
    if (Math.abs(x) < ground.halfX && Math.abs(z) < ground.halfZ) {
      const low = heightAt(ground, x, z) + CLEAR;
      if (camera.position.y < low) camera.position.y = low;
    }
    camera.lookAt(controls.target);
    // The rover a little under the middle of what the panels leave, with its route beyond it.
    const { x1, y0, y1 } = free.current, W = size.width, H = size.height;
    const sx = Math.round(W / 2 - x1 / 2), sy = Math.round(H / 2 - (y0 + (y1 - y0) * THREE.MathUtils.lerp(0.6, 0.5, out)));
    if (!camera.view || camera.view.offsetX !== sx || camera.view.offsetY !== sy || camera.view.fullWidth !== W || camera.view.fullHeight !== H) camera.setViewOffset(W, H, sx, sy, W, H);
    camera.updateMatrixWorld();
    place(W, H);
  });

  function place(W: number, H: number) {
    const b = free.current;
    /** Puts a mark and its label at a place; the label goes up and right of it, or left where the panel is in the way. */
    const put = (at: THREE.Vector3, mark: HTMLElement | null, half: number, label: HTMLElement | null, always: boolean) => {
      p.copy(at).project(camera);
      const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H;
      const on = p.z < 1 && x > 4 && x < b.x1 - 4 && y > b.y0 + 4 && y < b.y1 - 4 && (always || !hidden(ground, camera.position, at));
      show(mark, on);
      if (mark && on) mark.style.transform = `translate(${x - half}px, ${y - half}px)`;
      const [whole, part, h] = label ? sizeOf(label) : [0, 0, 0], ly = y - 18 - h;
      const end = Math.min(b.x1, ly + h > b.by.y ? b.by.x : Infinity) - 8;
      // Without its value where neither side has room for it (phones).
      const short = x + 18 + whole > end && x - 18 - whole < 8, w = short ? part : whole;
      label?.classList.toggle("is-short", short);
      const left = x + 18 + w > end, lx = left ? x - 18 - w : x + 18;
      const fits = on && lx > 8 && ly > b.y0 + 8;
      show(label, fits);
      if (label && fits) { label.classList.toggle("is-left", left); label.style.transform = `translate(${Math.round(lx)}px, ${Math.round(ly)}px)`; }
      return fits ? { x0: lx - 8, x1: lx + w + 8, y0: ly - 4, y1: ly + h + 4 } : null;
    };
    const r = put(rover, marks.rover, SQUARE / 2, marks.name, true);
    put(rover, marks.bracket, BRACKET / 2, null, true);
    const l = put(ground.stops[0].at, marks.site, SQUARE / 2, marks.landing, false);
    if (r && l && r.x0 < l.x1 && l.x0 < r.x1 && r.y0 < l.y1 && l.y0 < r.y1) show(marks.landing, false);
  }
  return null;
}
