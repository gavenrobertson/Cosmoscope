import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { readout } from "../lib/astro";
import type { BodyId } from "../lib/astro";
import { kmShort } from "../lib/format";
import { displayTime, getState } from "../state/store";
import { LOOKS } from "./looks";
import { registry } from "./registry";

// Overlay regions labels must not cover. Selectors match data-obstacle attributes.
const OBSTACLES = "[data-obstacle]";
const PRIORITY: BodyId[] = ["Sun", "Earth", "Mars", "Jupiter", "Saturn", "Venus", "Mercury", "Uranus", "Neptune"];
const tmp = new THREE.Vector3();
const up = new THREE.Vector3();
const ringU = new THREE.Vector3(), ringV = new THREE.Vector3(), ringP = new THREE.Vector3();
const RING_STEPS = 96;

interface Box { x: number; y: number; w: number; h: number }

/** Positions the DOM planet labels and the selection bracket each frame. */
export function LabelUpdater() {
  let lastSecond = -1;
  useFrame(({ camera, size }) => {
    const host = registry.canvasHost;
    if (!host) return;
    const W = size.width, H = size.height;
    const project = (v: THREE.Vector3) => {
      tmp.copy(v).project(camera);
      return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, behind: tmp.z > 1 };
    };
    const projRadius = (id: BodyId, p: { x: number; y: number }) => {
      const h = registry.bodies[id]!;
      up.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(h.radius).add(h.group.position);
      const e = project(up);
      return Math.hypot(e.x - p.x, e.y - p.y);
    };

    const { selected } = getState();
    const sel = registry.bodies[selected];
    const hostRect = host.getBoundingClientRect();
    const placed: Box[] = [];
    const labelBoxes = new Map<HTMLElement, Box>();
    let markBox: Box | null = null;

    if (sel && registry.mark) {
      const s = project(sel.group.position);
      const r = Math.max(14, projRadius(selected, s) + 8);
      markBox = { x: s.x - r, y: s.y - r, w: r * 2, h: r * 2 };
      registry.mark.style.visibility = s.behind ? "hidden" : "visible";
      registry.mark.style.width = registry.mark.style.height = `${Math.round(r * 2)}px`;
      registry.mark.style.transform = `translate(${Math.round(s.x - r)}px, ${Math.round(s.y - r)}px)`;
    }
    document.querySelectorAll<HTMLElement>(OBSTACLES).forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width && b.height) placed.push({ x: b.left - hostRect.left, y: b.top - hostRect.top, w: b.width, h: b.height });
    });

    const sec = Math.floor(Date.now() / 1000);
    const refreshValues = sec !== lastSecond;
    lastSecond = sec;

    for (const id of [selected, ...PRIORITY.filter((p) => p !== selected)]) {
      const el = registry.labels[id];
      const h = registry.bodies[id];
      if (!el || !h) continue;
      if (refreshValues && (id === selected || id === "Sun" || id === "Earth")) {
        const v = el.querySelector(".label-val");
        if (v) v.textContent = id === "Earth" ? "You are here" : kmShort(readout(id, displayTime()).km);
      }
      const p = project(h.group.position);
      const gap = id === selected && markBox ? markBox.w * 0.375 + 4 : Math.max(10, projRadius(id, p) * 0.75 + 8);
      const w = el.offsetWidth || 80, hh = el.offsetHeight || 16;
      const others = placed.concat(markBox && id !== selected ? [markBox] : []);
      const hits = (b: Box) => others.some((q) => b.x < q.x + q.w + 6 && b.x + b.w + 6 > q.x && b.y < q.y + q.h + 4 && b.y + b.h + 4 > q.y);
      const fits = (b: Box) => b.x >= 4 && b.y >= 0 && b.x + b.w <= W - 4 && b.y + b.h <= H;
      let box = { x: p.x + gap, y: p.y - hh - gap, w, h: hh };
      if (!fits(box) || hits(box)) box = { x: p.x - gap - w, y: p.y - hh - gap, w, h: hh };
      const show = !p.behind && fits(box) && !hits(box);
      el.style.visibility = show ? "visible" : "hidden";
      el.classList.toggle("is-left", box.x < p.x);
      el.classList.toggle("is-selected", id === selected);
      el.style.transform = show ? `translate(${Math.round(box.x)}px, ${Math.round(box.y)}px)` : "translate(0, 0)";
      if (show) { placed.push(box); labelBoxes.set(el, box); }
    }

    // Backing (DESIGN.md, --bg-raised): UI gets a solid panel only while the selected body's disk,
    // or Saturn's ring, is behind it. Ring points are sampled where they land on screen, so a ring
    // seen edge-on doesn't back UI over empty sky.
    const backed = document.querySelectorAll<HTMLElement>("[data-backing]");
    let disk: { x: number; y: number; r: number } | null = null;
    const ring: { x: number; y: number }[] = [];
    if (sel) {
      const s = project(sel.group.position);
      // The silhouette subtends asin(r/d), wider than a point one radius off-center (atan) when close.
      const d = camera.position.distanceTo(sel.group.position);
      const alpha = Math.asin(Math.min(1, sel.radius / d));
      const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2);
      const r = d <= sel.radius ? Infinity : (Math.tan(alpha) / Math.tan(fov)) * (H / 2);
      if (!s.behind) disk = { x: s.x, y: s.y, r: r * (selected === "Sun" ? 1.2 : 1.03) };
      const rr = LOOKS[selected].ring;
      if (rr) {
        ringU.set(1, 0, 0).cross(sel.pole);
        if (ringU.lengthSq() < 1e-6) ringU.set(0, 0, 1).cross(sel.pole);
        ringU.normalize();
        ringV.crossVectors(sel.pole, ringU).normalize();
        for (const k of [rr[0], (rr[0] + rr[1]) / 2, rr[1]]) {
          for (let i = 0; i < RING_STEPS; i++) {
            const a = (i / RING_STEPS) * Math.PI * 2, d = k * sel.radius;
            ringP.copy(sel.group.position).addScaledVector(ringU, Math.cos(a) * d).addScaledVector(ringV, Math.sin(a) * d);
            const q = project(ringP);
            if (!q.behind) ring.push(q);
          }
        }
      }
    }
    const M = 8; // px of sky kept between a planet and unbacked text
    // Read every box before toggling any class, so the toggles don't force a layout per element.
    // Labels use the boxes placed above; a hidden label is never backed.
    const states = Array.from(backed, (el) => {
      if (!disk || el.style.visibility === "hidden") return false;
      let b = labelBoxes.get(el);
      if (!b) {
        const r = el.getBoundingClientRect();
        b = { x: r.left - hostRect.left, y: r.top - hostRect.top, w: r.width, h: r.height };
      }
      const x0 = b.x - M, y0 = b.y - M, x1 = b.x + b.w + M, y1 = b.y + b.h + M;
      const cx = Math.min(Math.max(disk.x, x0), x1), cy = Math.min(Math.max(disk.y, y0), y1);
      return Math.hypot(cx - disk.x, cy - disk.y) < disk.r || ring.some((q) => q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1);
    });
    backed.forEach((el, i) => el.classList.toggle("is-backed", states[i]));
  }, 2);
  return null;
}
