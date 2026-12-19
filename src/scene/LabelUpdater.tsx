import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { readout } from "../lib/astro";
import type { BodyId } from "../lib/astro";
import { distShort } from "../lib/format";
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
const fullWidth = new WeakMap<HTMLElement, number>();
const BACKING = 12; // the default backing inset, --space-3 (base.css)

interface Box { x: number; y: number; w: number; h: number }

/** Positions the DOM planet labels and the selection bracket each frame. */
export function LabelUpdater() {
  let lastSecond = -1;
  let lastUnits = getState().units;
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

    /** Screen points on circles of the given radii (in body radii) in a body's ring plane; those behind the camera are skipped. */
    const ringPoints = (h: { group: THREE.Object3D; radius: number; pole: THREE.Vector3 }, radii: number[], steps: number, each: (q: { x: number; y: number }) => void) => {
      ringU.set(1, 0, 0).cross(h.pole);
      if (ringU.lengthSq() < 1e-6) ringU.set(0, 0, 1).cross(h.pole);
      ringU.normalize();
      ringV.crossVectors(h.pole, ringU).normalize();
      for (const k of radii) {
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2, dk = k * h.radius;
          ringP.copy(h.group.position).addScaledVector(ringU, Math.cos(a) * dk).addScaledVector(ringV, Math.sin(a) * dk);
          const q = project(ringP);
          if (!q.behind) each(q);
        }
      }
    };

    const { selected } = getState();
    const sel = registry.bodies[selected];
    const hostRect = host.getBoundingClientRect();
    const placed: Box[] = [];
    const labelBoxes = new Map<HTMLElement, Box>();
    let markBox: Box | null = null;

    if (sel && registry.mark) {
      const s = project(sel.group.position);
      const r = projRadius(selected, s);
      let x0 = s.x - r, x1 = s.x + r, y0 = s.y - r, y1 = s.y + r;
      // A ringed body's bracket frames the rings too: they are part of the body.
      const rr = LOOKS[selected].ring;
      if (rr) ringPoints(sel, [rr[1]], 48, (q) => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
      const pad = 8, min = 14;
      const hw = Math.max(min, (x1 - x0) / 2 + pad), hh = Math.max(min, (y1 - y0) / 2 + pad);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      markBox = { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2 };
      registry.mark.style.visibility = s.behind ? "hidden" : "visible";
      registry.mark.style.width = `${Math.round(hw * 2)}px`;
      registry.mark.style.height = `${Math.round(hh * 2)}px`;
      registry.mark.style.transform = `translate(${Math.round(cx - hw)}px, ${Math.round(cy - hh)}px)`;
    }
    // A backed block's panel reaches past its box by its backing inset, so keep labels off that too.
    document.querySelectorAll<HTMLElement>(OBSTACLES).forEach((el) => {
      const b = el.getBoundingClientRect();
      let mx = 0, my = 0;
      if (el.hasAttribute("data-backing")) {
        const cs = getComputedStyle(el), inset = (v: string) => (v.trim() ? parseFloat(v) : BACKING);
        mx = inset(cs.getPropertyValue("--backing-x"));
        my = inset(cs.getPropertyValue("--backing-y"));
      }
      if (b.width && b.height) placed.push({ x: b.left - hostRect.left - mx, y: b.top - hostRect.top - my, w: b.width + 2 * mx, h: b.height + 2 * my });
    });

    const sec = Math.floor(Date.now() / 1000);
    const units = getState().units;
    const refreshValues = sec !== lastSecond || units !== lastUnits; // a unit switch shows at once
    lastSecond = sec;
    lastUnits = units;

    // Bodies are obstacles too, so no label sits on another planet's disk (the Sun's with its glow).
    const disks = new Map<BodyId, Box>();
    for (const id of PRIORITY) {
      const h = registry.bodies[id];
      if (!h) continue;
      const p = project(h.group.position);
      if (p.behind) continue;
      const r = Math.max(4, projRadius(id, p) * h.glowScale);
      disks.set(id, { x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });
    }

    for (const id of [selected, ...PRIORITY.filter((p) => p !== selected)]) {
      const el = registry.labels[id];
      const h = registry.bodies[id];
      if (!el || !h) continue;
      if (refreshValues && (id === selected || id === "Sun" || id === "Earth")) {
        const v = el.querySelector(".label-val");
        if (v) v.textContent = id === "Earth" ? "You are here" : distShort(readout(id, displayTime()).km, units);
      }
      const p = project(h.group.position);
      // The selected label sits just outside a corner of its bracket, so it never lands on the body or its rings.
      // The offsets put the leader's start (10 px across, 7 px down from the label's corner) just past the bracket's corner.
      const gx = id === selected && markBox ? markBox.w / 2 + 12 : Math.max(10, projRadius(id, p) * h.glowScale * 0.75 + 8);
      const gy = id === selected && markBox ? markBox.h / 2 + 9 : gx;
      const mx = id === selected && markBox ? markBox.x + markBox.w / 2 : p.x, my = id === selected && markBox ? markBox.y + markBox.h / 2 : p.y;
      const others = placed.concat(markBox && id !== selected ? [markBox] : [], [...disks].filter(([d]) => d !== id).map(([, b]) => b));
      const hits = (b: Box) => others.some((q) => b.x < q.x + q.w + 6 && b.x + b.w + 6 > q.x && b.y < q.y + q.h + 4 && b.y + b.h + 4 > q.y);
      const fits = (b: Box) => b.x >= 4 && b.y >= 0 && b.x + b.w <= W - 4 && b.y + b.h <= H;
      // Above right, above left, below right, below left; then the same without the value.
      const hh = el.offsetHeight || 16;
      // While a label is short its full width can't be measured, so keep the last one seen.
      if (!el.classList.contains("is-short")) fullWidth.set(el, el.offsetWidth || 80);
      const full = fullWidth.get(el) ?? 80, short = (el.firstElementChild as HTMLElement | null)?.offsetWidth || full;
      let box: Box | null = null, left = false, below = false, isShort = false;
      for (const w of full === short ? [full] : [full, short]) {
        for (const [l, b] of [[false, false], [true, false], [false, true], [true, true]] as const) {
          const c = { x: l ? mx - gx - w : mx + gx, y: b ? my + gy : my - hh - gy, w, h: hh };
          if (fits(c) && !hits(c)) { box = c; left = l; below = b; isShort = w !== full; break; }
        }
        if (box) break;
      }
      const show = !p.behind && !!box;
      el.style.visibility = show ? "visible" : "hidden";
      el.classList.toggle("is-left", left);
      el.classList.toggle("is-below", below);
      el.classList.toggle("is-short", isShort);
      el.classList.toggle("is-selected", id === selected);
      el.style.transform = show ? `translate(${Math.round(box!.x)}px, ${Math.round(box!.y)}px)` : "translate(0, 0)";
      if (show) { placed.push(box!); labelBoxes.set(el, box!); }
    }

    // Backing (DESIGN.md, --bg-raised): UI gets a solid panel only while a body's disk, or
    // Saturn's ring, is behind it. Ring points are sampled where they land on screen, so a ring
    // seen edge-on doesn't back UI over empty sky.
    const backed = document.querySelectorAll<HTMLElement>("[data-backing]");
    const circles: { id: BodyId; x: number; y: number; r: number; glow: boolean }[] = [];
    const ring: { x: number; y: number }[] = [];
    const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2);
    for (const id of PRIORITY) {
      const h = registry.bodies[id];
      if (!h) continue;
      const s = project(h.group.position);
      // The silhouette subtends asin(r/d), wider than a point one radius off-center (atan) when close.
      const d = camera.position.distanceTo(h.group.position);
      const alpha = Math.asin(Math.min(1, h.radius / d));
      const r = d <= h.radius ? Infinity : (Math.tan(alpha) / Math.tan(fov)) * (H / 2);
      // A body a few pixels across doesn't hurt legibility, and backing for it would flicker as time scrubs.
      if (!s.behind && r >= 4) circles.push({ id, x: s.x, y: s.y, r: r * h.glowScale, glow: h.glowScale > 1.05 });
      const rr = LOOKS[id].ring;
      if (rr) ringPoints(h, [rr[0], (rr[0] + rr[1]) / 2, rr[1]], RING_STEPS, (q) => ring.push(q));
    }
    const M = 8; // px of sky kept between a planet and unbacked text
    // Read every box before toggling any class, so the toggles don't force a layout per element.
    // Labels use the boxes placed above; a hidden label is never backed.
    const labelOf = new Map<HTMLElement, string>(Object.entries(registry.labels).map(([id, el]) => [el as HTMLElement, id]));
    const states = Array.from(backed, (el) => {
      const own = labelOf.get(el); // a label sits beside its own body by design, but not on its glow
      if (el.style.visibility === "hidden") return false;
      let b = labelBoxes.get(el);
      if (!b) {
        const r = el.getBoundingClientRect();
        b = { x: r.left - hostRect.left, y: r.top - hostRect.top, w: r.width, h: r.height };
      }
      // Labels already keep 4–6 px off other disks when placed; only a real overlap backs one.
      const m = own ? 4 : M;
      const x0 = b.x - m, y0 = b.y - m, x1 = b.x + b.w + m, y1 = b.y + b.h + m;
      return circles.some((c) => (c.id !== own || c.glow) && Math.hypot(Math.min(Math.max(c.x, x0), x1) - c.x, Math.min(Math.max(c.y, y0), y1) - c.y) < c.r)
        || ring.some((q) => q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1);
    });
    backed.forEach((el, i) => el.classList.toggle("is-backed", states[i]));
  }, 2);
  return null;
}
