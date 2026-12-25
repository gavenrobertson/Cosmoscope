import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { readout } from "../lib/astro";
import { CRAFT_IDS, isCraft, type BodyId, type TargetId } from "../lib/astro";
import { distShort } from "../lib/format";
import { tokenNumber } from "../lib/oklch";
import { displayTime, getState, subscribe } from "../state/store";
import { LOOKS } from "./looks";
import { registry, spotOf, type BodyHandle } from "./registry";

// Overlay regions labels must not cover. Selectors match data-obstacle attributes.
const OBSTACLES = "[data-obstacle]";
const PRIORITY: BodyId[] = ["Sun", "Earth", "Mars", "Jupiter", "Saturn", "Venus", "Mercury", "Uranus", "Neptune"];
/** Labels in the order they get their places: the planets' before the spacecraft's. */
const LABELS: TargetId[] = [...PRIORITY, ...CRAFT_IDS];
/** Half a spacecraft marker, in pixels (scene.css). */
const MARKER = 3;
const tmp = new THREE.Vector3();
const up = new THREE.Vector3();
const ringU = new THREE.Vector3(), ringV = new THREE.Vector3(), ringP = new THREE.Vector3();
const tickA = new THREE.Vector3(), tickB = new THREE.Vector3(), tickEnds = [tickA, tickB];
/** project()'s result, reused: read what you need from it before projecting again. */
const scr = { x: 0, y: 0, behind: false };
const RING_STEPS = 96;
const fullWidth = new WeakMap<HTMLElement, number>();

interface Box { x: number; y: number; w: number; h: number }

/** Whether the segment crosses the rectangle (Liang-Barsky clipping). */
function segmentHits(x0: number, y0: number, x1: number, y1: number, bx0: number, by0: number, bx1: number, by1: number) {
  if (Math.max(x0, x1) < bx0 || Math.min(x0, x1) > bx1 || Math.max(y0, y1) < by0 || Math.min(y0, y1) > by1) return false;
  const dx = x1 - x0, dy = y1 - y0;
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 4; k++) {
    const p = k === 0 ? -dx : k === 1 ? dx : k === 2 ? -dy : dy;
    const q = k === 0 ? x0 - bx0 : k === 1 ? bx1 - x0 : k === 2 ? y0 - by0 : by1 - y0;
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

/** Positions the DOM planet labels and the selection bracket each frame. */
export function LabelUpdater() {
  const st = useRef({ lastSecond: -1, lastUnits: getState().units, lastSelected: null as TargetId | null, dirty: true, sig: [] as number[], segs: new Float32Array(256), kept: new Map<TargetId, string>() }).current;
  // Store changes (selection, units, sheets) and late web fonts (label widths) aren't in the
  // per-frame signature below, so they force the next frame through.
  useEffect(() => {
    const invalidate = () => { st.dirty = true; };
    const unsub = subscribe(invalidate);
    document.fonts?.addEventListener("loadingdone", invalidate);
    return () => { unsub(); document.fonts?.removeEventListener("loadingdone", invalidate); };
  }, [st]);
  useFrame(({ camera, size }) => {
    const host = registry.canvasHost;
    if (!host) return;
    const W = size.width, H = size.height;

    // Skip the frame when nothing labels depend on has changed: the camera, the canvas, the bodies,
    // the day ticks, the overlay boxes, and the wall-clock second (the label values).
    const { selected, units } = getState();
    const sec = Math.floor(Date.now() / 1000);
    const hostRect = host.getBoundingClientRect();
    const obstacles = document.querySelectorAll<HTMLElement>(OBSTACLES);
    const backed = document.querySelectorAll<HTMLElement>("[data-backing]");
    const labelEls: (HTMLElement | undefined)[] = Object.values(registry.labels);
    let n = 0, changed = st.dirty;
    const put = (v: number) => { if (st.sig[n] !== v) { st.sig[n] = v; changed = true; } n++; };
    put(sec); put(W); put(H); put(hostRect.left); put(hostRect.top);
    camera.matrixWorld.elements.forEach(put);
    camera.projectionMatrix.elements.forEach(put);
    put(registry.mark ? 1 : 0);
    for (const id of PRIORITY) {
      const h = registry.bodies[id];
      put(registry.labels[id] ? 1 : 0);
      put(h ? 1 : 0);
      if (h) { put(h.group.position.x); put(h.group.position.y); put(h.group.position.z); put(h.glowScale); }
    }
    for (const id of CRAFT_IDS) { const c = registry.crafts[id]; put(c.flying ? 1 : 0); put(c.position.x); put(c.position.y); put(c.position.z); }
    const tickSets = [...registry.ticks, registry.craftTicks, registry.lightTicks].filter((t) => t !== null);
    for (const t of tickSets) { put(t.visible ? 1 : 0); put((t.geometry.getAttribute("position") as THREE.BufferAttribute | undefined)?.version ?? -1); put(t.geometry.drawRange.count); }
    const light = registry.light;
    put(light.shown ? light.version : -1);
    const rectOf = (el: HTMLElement) => { const r = el.getBoundingClientRect(); put(r.left); put(r.top); put(r.width); put(r.height); };
    put(obstacles.length); obstacles.forEach(rectOf);
    put(backed.length); backed.forEach((el) => { if (!labelEls.includes(el)) rectOf(el); });
    // The scene's focus frame, while it shows (scene.css): its lines are kept off labels like day ticks.
    const frameEl = host.matches(":focus-visible") ? document.querySelector<HTMLElement>(".scene-focus") : null;
    put(frameEl ? 1 : 0); if (frameEl) rectOf(frameEl);
    if (st.sig.length !== n) { st.sig.length = n; changed = true; }
    if (!changed) return;
    st.dirty = false;

    const project = (v: THREE.Vector3) => {
      tmp.copy(v).project(camera);
      scr.x = (tmp.x * 0.5 + 0.5) * W; scr.y = (-tmp.y * 0.5 + 0.5) * H; scr.behind = tmp.z > 1;
      return scr;
    };
    const projRadius = (id: BodyId, px: number, py: number) => {
      const h = registry.bodies[id]!;
      up.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(h.drawn).add(h.group.position);
      const e = project(up);
      return Math.hypot(e.x - px, e.y - py);
    };
    // A disk's silhouette subtends asin(r/d), wider than a point one radius off-centre (atan) when close.
    const fovHalf = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2);
    const diskRadius = (h: BodyHandle) => {
      const d = camera.position.distanceTo(h.group.position);
      return d <= h.drawn ? Infinity : (Math.tan(Math.asin(h.drawn / d)) / Math.tan(fovHalf)) * (H / 2);
    };

    /** Screen points on circles of the given radii (in body radii) in a body's ring plane; those behind the camera are skipped. */
    const ringPoints = (h: { group: THREE.Object3D; drawn: number; pole: THREE.Vector3 }, radii: number[], steps: number, each: (q: { x: number; y: number }) => void) => {
      ringU.set(1, 0, 0).cross(h.pole);
      if (ringU.lengthSq() < 1e-6) ringU.set(0, 0, 1).cross(h.pole);
      ringU.normalize();
      ringV.crossVectors(h.pole, ringU).normalize();
      for (const k of radii) {
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2, dk = k * h.drawn;
          ringP.copy(h.group.position).addScaledVector(ringU, Math.cos(a) * dk).addScaledVector(ringV, Math.sin(a) * dk);
          const q = project(ringP);
          if (!q.behind) each(q);
        }
      }
    };

    // The spacecraft markers. One behind a planet is hidden with its label, unless it's the followed one, whose place is always marked; one inside a planet's enlarged disc
    // (a flyby, a launch) shows on it, because that's where it is.
    const markers = new Map<TargetId, { x: number; y: number }>();
    for (const id of CRAFT_IDS) {
      const c = registry.crafts[id];
      let p = null as { x: number; y: number } | null;
      if (c.flying) {
        const s = project(c.position);
        if (!s.behind) p = { x: s.x, y: s.y };
        const d = camera.position.distanceTo(c.position);
        for (const b of id === selected ? [] : PRIORITY) {
          const h = registry.bodies[b];
          if (!p || !h || c.position.distanceTo(h.group.position) <= h.drawn || camera.position.distanceTo(h.group.position) > d) continue;
          const q = project(h.group.position);
          if (!q.behind && Math.hypot(q.x - p.x, q.y - p.y) < diskRadius(h)) p = null;
        }
      }
      c.shown = !!p;
      if (p) markers.set(id, p);
      if (!c.marker) continue;
      c.marker.style.visibility = p ? "visible" : "hidden";
      if (p) c.marker.style.transform = `translate(${Math.round(p.x) - MARKER}px, ${Math.round(p.y) - MARKER}px)`;
    }

    const sel = isCraft(selected) ? undefined : registry.bodies[selected];
    const spot = spotOf(selected);
    const placed: Box[] = [];
    const labelBoxes = new Map<HTMLElement, Box>();
    let markBox: Box | null = null;

    if (registry.mark && !spot) registry.mark.style.visibility = "hidden"; // a spacecraft before its launch, or gone from its path
    if (spot && registry.mark) {
      const { x: sx, y: sy, behind: past } = project(spot);
      const behind = past || (isCraft(selected) && !markers.has(selected));
      const r = sel ? projRadius(selected as BodyId, sx, sy) : MARKER;
      let x0 = sx - r, x1 = sx + r, y0 = sy - r, y1 = sy + r;
      // A ringed body's bracket frames the rings too: they are part of the body.
      const rr = sel && LOOKS[selected as BodyId].ring;
      if (rr) ringPoints(sel, [rr[1]], 48, (q) => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
      const pad = 8, min = 14;
      const hw = Math.max(min, (x1 - x0) / 2 + pad), hh = Math.max(min, (y1 - y0) / 2 + pad);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      markBox = { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2 };
      registry.mark.style.visibility = behind ? "hidden" : "visible";
      registry.mark.style.width = `${Math.round(hw * 2)}px`;
      registry.mark.style.height = `${Math.round(hh * 2)}px`;
      registry.mark.style.transform = `translate(${Math.round(cx - hw)}px, ${Math.round(cy - hh)}px)`;
    }
    // A backed block's panel reaches past its box by its backing inset, so keep labels off that too.
    const backing = tokenNumber("--space-3", 12); // the default backing inset (base.css)
    obstacles.forEach((el) => {
      const b = el.getBoundingClientRect();
      let mx = 0, my = 0;
      if (el.hasAttribute("data-backing")) {
        const cs = getComputedStyle(el), inset = (v: string) => (v.trim() ? parseFloat(v) : backing);
        mx = inset(cs.getPropertyValue("--backing-x"));
        my = inset(cs.getPropertyValue("--backing-y"));
      }
      if (b.width && b.height) placed.push({ x: b.left - hostRect.left - mx, y: b.top - hostRect.top - my, w: b.width + 2 * mx, h: b.height + 2 * my });
    });
    // A body whose centre is under a panel is hidden by it, and its brackets would only poke out past the panel's
    // edge (320 x 256, where the band above the clock is too short to frame a body in): no brackets then.
    if (markBox && registry.mark) {
      const cx = markBox.x + markBox.w / 2, cy = markBox.y + markBox.h / 2;
      if (placed.some((q) => cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h)) registry.mark.style.visibility = "hidden";
    }

    // A unit switch or a new selection shows at once, not at the next second.
    const refreshValues = sec !== st.lastSecond || units !== st.lastUnits || selected !== st.lastSelected;
    st.lastSecond = sec;
    st.lastUnits = units;
    st.lastSelected = selected;

    // Following a spacecraft, the Sun's glow fills much of the view: labels sit on it, backed, and keep off its disc alone.
    const follows = isCraft(selected);
    // With spacecraft in the scene the labels are crowded and often backed, so they keep a backing's width apart.
    const gap = markers.size ? { x: 14, y: 5, edge: 12 } : { x: 6, y: 4, edge: 4 };
    // Bodies are obstacles too, so no label sits on another planet's disk (the Sun's with its glow).
    const disks = new Map<BodyId, Box>();
    for (const id of PRIORITY) {
      const h = registry.bodies[id];
      if (!h) continue;
      const p = project(h.group.position);
      if (p.behind) continue;
      const r = Math.max(4, diskRadius(h) * (follows ? 1 : h.glowScale));
      disks.set(id, { x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });
    }

    // Day ticks: a tick through a label's text makes it unreadable, so labels keep off them where they
    // can and are backed where they can't. Each tick is projected once, as a screen segment, after
    // clipping it to the near plane (a tick reaching behind the camera would otherwise project wrongly).
    const zNear = -(camera as THREE.PerspectiveCamera).near;
    let segN = 0;
    const room = (more: number) => { if (st.segs.length < segN + more) { const g = new Float32Array((segN + more) * 2); g.set(st.segs); st.segs = g; } };
    /** Adds tickA to tickB, in the camera's space. */
    const addSegment = () => {
      const za = tickA.z, zb = tickB.z;
      if (za > zNear && zb > zNear) return;
      if (za > zNear) tickA.lerp(tickB, (za - zNear) / (za - zb));
      else if (zb > zNear) tickB.lerp(tickA, (zb - zNear) / (zb - za));
      for (const v of tickEnds) {
        v.applyMatrix4(camera.projectionMatrix);
        st.segs[segN++] = (v.x * 0.5 + 0.5) * W;
        st.segs[segN++] = (-v.y * 0.5 + 0.5) * H;
      }
    };
    // The Light delay line first (it's drawn in the scene's own space): labels keep off it as off a tick.
    if (light.shown) {
      room(light.pieces * 4);
      for (let i = 0; i < light.pieces * 6; i += 6) {
        tickA.fromArray(light.points, i).applyMatrix4(camera.matrixWorldInverse);
        tickB.fromArray(light.points, i + 3).applyMatrix4(camera.matrixWorldInverse);
        addSegment();
      }
    }
    const lightN = segN;
    for (const t of tickSets) {
      const pos = t.visible ? t.geometry.getAttribute("position") : undefined;
      if (!pos) continue;
      // Only the drawn ticks: the buffer's tail holds stale ones (Orbits.tsx).
      const count = Math.min(pos.count, t.geometry.drawRange.count);
      room(count * 2);
      for (let i = 0; i + 1 < count; i += 2) {
        tickA.fromBufferAttribute(pos, i).applyMatrix4(t.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        tickB.fromBufferAttribute(pos, i + 1).applyMatrix4(t.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        addSegment();
      }
    }
    // The focus frame's four lines, along the middle of its 2 px border, as four more segments: a label that
    // can only sit across one (the selected body's, in the gutter beside the rail) gets the solid backing,
    // which covers the line, instead of the line running through its name.
    if (frameEl) {
      const f = frameEl.getBoundingClientRect();
      const x0 = f.left - hostRect.left + 1, y0 = f.top - hostRect.top + 1, x1 = f.right - hostRect.left - 1, y1 = f.bottom - hostRect.top - 1;
      if (st.segs.length < segN + 16) { const g = new Float32Array(segN + 16); g.set(st.segs); st.segs = g; }
      st.segs.set([x0, y0, x1, y0, x1, y0, x1, y1, x1, y1, x0, y1, x0, y1, x0, y0], segN);
      segN += 16;
    }
    const segs = st.segs;
    const onTicks = (b: Box, end = segN) => {
      for (let i = 0; i < end; i += 4) if (segmentHits(segs[i], segs[i + 1], segs[i + 2], segs[i + 3], b.x - 2, b.y - 2, b.x + b.w + 2, b.y + b.h + 2)) return true;
      return false;
    };
    const onLight = (b: Box) => onTicks(b, lightN);
    /** Roughly how much of the light's line a box covers, in pixels. */
    const lightUnder = (b: Box) => {
      let n = 0;
      for (let i = 0; i < lightN; i += 4) {
        const long = Math.hypot(segs[i + 2] - segs[i], segs[i + 3] - segs[i + 1]), steps = Math.max(1, Math.ceil(long / 4));
        for (let j = 0; j < steps; j++) {
          const k = (j + 0.5) / steps, x = segs[i] + (segs[i + 2] - segs[i]) * k, y = segs[i + 1] + (segs[i + 3] - segs[i + 1]) * k;
          if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) n += long / steps;
        }
      }
      return n;
    };
    const onTick = new Set<HTMLElement>();

    // While a pulse of light crosses, Earth is where it's going: its label comes next, and both ends always have their names.
    const flown = getState().crossing, goal: TargetId | null = flown ? "Earth" : null;
    // ...and once it has left, the two ends' labels stay where they were put, for as long as they fit there.
    if (!flown || flown.phase === "framing") st.kept.clear();
    for (const id of new Set<TargetId>([selected, ...(goal ? [goal] : []), ...LABELS])) {
      const el = registry.labels[id];
      const h = isCraft(id) ? undefined : registry.bodies[id];
      const at = isCraft(id) ? markers.get(id) : h && project(h.group.position);
      if (!el) continue;
      if (!at) { if (isCraft(id)) el.style.visibility = "hidden"; continue; }
      // Only the selected body, the Sun, Earth and the spacecraft carry a value; any other label's is cleared, so a
      // body selected earlier doesn't keep a stale distance. Selected, Earth shows its measured distance
      // from the Sun like any other body; otherwise "You are here", which is no measurement, so it goes
      // without the tick brackets (scene.css).
      if (refreshValues) {
        const v = el.querySelector(".label-val");
        const here = id === "Earth" && id !== selected;
        const value = here ? "You are here" : id === selected || id === "Sun" || isCraft(id) ? distShort(readout(id, displayTime())?.km ?? 0, units) : "";
        if (v && v.textContent !== value) v.textContent = value;
        v?.classList.toggle("is-plain", here);
      }
      const px = at.x, py = at.y, behind = "behind" in at && at.behind;
      // The selected label sits just outside a corner of its bracket, so it never lands on the body or its rings.
      // The offsets put the leader's start (10 px across, 7 px down from the label's corner) just past the bracket's corner.
      const gx = id === selected && markBox ? markBox.w / 2 + 12 : Math.max(10, (h ? diskRadius(h) * (follows ? 1 : h.glowScale) * 0.75 : MARKER) + 8);
      const gy = id === selected && markBox ? markBox.h / 2 + 9 : gx;
      const mx = id === selected && markBox ? markBox.x + markBox.w / 2 : px, my = id === selected && markBox ? markBox.y + markBox.h / 2 : py;
      // Something on a disc (a craft at a flyby, a planet crossing the Sun) has every place beside it on that disc
      // too, so its label goes there, backed.
      const on = (b: Box) => Math.hypot(px - b.x - b.w / 2, py - b.y - b.h / 2) < b.w / 2;
      const sun = registry.bodies.Sun;
      const crossing = follows && !!h && !!sun && camera.position.distanceTo(h.group.position) < camera.position.distanceTo(sun.group.position);
      const others = placed.slice();
      if (markBox && id !== selected && !(isCraft(id) && markBox.w > 100 && on(markBox))) others.push(markBox);
      for (const [d, b] of disks) if (d !== id && !((isCraft(id) || (d === "Sun" && crossing)) && on(b))) others.push(b);
      const unmarked = others.slice(); // the places left if a spacecraft's marker may sit on the label
      for (const [d, m] of markers) if (d !== id) for (const list of d === selected ? [others, unmarked] : [others]) list.push({ x: m.x - MARKER, y: m.y - MARKER, w: 2 * MARKER, h: 2 * MARKER });
      const hits = (b: Box, list = others) => list.some((q) => b.x < q.x + q.w + gap.x && b.x + b.w + gap.x > q.x && b.y < q.y + q.h + gap.y && b.y + b.h + gap.y > q.y);
      const edge = id === goal ? 4 : gap.edge;
      const fits = (b: Box) => b.x >= edge && b.y >= 0 && b.x + b.w <= W - edge && b.y + b.h <= H;
      // Above right, above left, below right, below left; then the same without the value. First
      // only places clear of the day ticks, then any place (backed, below).
      const hh = el.offsetHeight || 16;
      // While a label is short its full width can't be measured, so keep the last one seen.
      if (!el.classList.contains("is-short")) fullWidth.set(el, el.offsetWidth || 80);
      const full = fullWidth.get(el) ?? 80, short = (el.firstElementChild as HTMLElement | null)?.offsetWidth || full;
      let box: Box | null = null, left = false, below = false, isShort = false;
      const ends = goal !== null && (id === goal || id === selected), kept = st.kept.get(id);
      // While a pulse crosses, nothing covers its line, except an end with no other place (below).
      place: for (const pass of ["kept", "clear", "any"]) {
        if (pass === "kept" && kept === undefined) continue;
        for (const w of full === short ? [full] : [full, short]) {
          for (const [l, b] of [[false, false], [true, false], [false, true], [true, true]] as const) {
            const c = { x: l ? mx - gx - w : mx + gx, y: b ? my + gy : my - hh - gy, w, h: hh }, key = `${l} ${b} ${w === full}`;
            if (!fits(c) || hits(c) || (pass === "kept" && key !== kept) || (pass === "clear" && onTicks(c)) || (goal && onLight(c))) continue;
            box = c; left = l; below = b; isShort = w !== full;
            if (ends && flown?.phase !== "framing") st.kept.set(id, key);
            break place;
          }
        }
      }
      // Then the least of the line covered; then the same with a marker on it; then anywhere clear of the panels, the
      // other labels and the planets themselves, if not of their glow or of a marker.
      const solid = () => [...placed, ...PRIORITY.flatMap((d) => {
        const p = d !== id && disks.has(d) ? project(registry.bodies[d]!.group.position) : null, r = p ? diskRadius(registry.bodies[d]!) : 0;
        return p ? [{ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }] : [];
      })];
      if (!box && ends) for (const list of [others, unmarked, solid()]) {
        let least = Infinity;
        for (const [l, b] of [[false, false], [true, false], [false, true], [true, true]] as const) {
          const c = { x: l ? mx - gx - short : mx + gx, y: b ? my + gy : my - hh - gy, w: short, h: hh }, over = fits(c) && !hits(c, list) ? lightUnder(c) : Infinity;
          if (over < least) { least = over; box = c; left = l; below = b; isShort = short !== full; }
        }
        if (box) { if (list !== others) onTick.add(el); break; } // backed, whatever is behind it
      }
      // The followed spacecraft always has its name: centred over or under its bracket if there's no room beside it.
      const centred = !box && ((isCraft(id) && id === selected) || ends);
      if (centred) {
        // ...and over a planet, backed, if it's passing one with no sky near enough.
        place: for (const clear of [true, false]) for (const w of [full, short]) {
          for (const b of [true, false]) {
            const c = { x: Math.max(gap.edge, Math.min(W - gap.edge - w, mx - w / 2)), y: b ? my + gy : my - hh - gy, w, h: hh };
            if (fits(c) && !(clear ? hits(c) : placed.some((q) => c.x < q.x + q.w && c.x + c.w > q.x && c.y < q.y + q.h && c.y + c.h > q.y))) { box = c; below = b; isShort = w !== full; break place; }
          }
        }
      }
      const show = !behind && !!box;
      el.style.visibility = show ? "visible" : "hidden";
      el.classList.toggle("is-left", left);
      el.classList.toggle("is-centred", centred);
      el.classList.toggle("is-below", below);
      el.classList.toggle("is-short", isShort);
      el.classList.toggle("is-selected", id === selected);
      el.style.transform = show ? `translate(${Math.round(box!.x)}px, ${Math.round(box!.y)}px)` : "translate(0, 0)";
      if (show) { placed.push(box!); labelBoxes.set(el, box!); if (onTicks(box!)) onTick.add(el); }
    }

    // Backing (DESIGN.md, --bg-raised): UI gets a solid panel only while a body's disk, or
    // Saturn's ring, is behind it. Ring points are sampled where they land on screen, so a ring
    // seen edge-on doesn't back UI over empty sky.
    const circles: { id: BodyId; x: number; y: number; r: number; glow: boolean }[] = [];
    const ring: number[] = []; // x, y pairs
    for (const id of PRIORITY) {
      const h = registry.bodies[id];
      if (!h) continue;
      const s = project(h.group.position);
      const r = diskRadius(h);
      // A body a few pixels across doesn't hurt legibility, and backing for it would flicker as time scrubs.
      if (!s.behind && r >= 4) circles.push({ id, x: s.x, y: s.y, r: r * h.glowScale, glow: h.glowScale > 1.05 });
      const rr = LOOKS[id].ring;
      if (rr) ringPoints(h, [rr[0], (rr[0] + rr[1]) / 2, rr[1]], RING_STEPS, (q) => ring.push(q.x, q.y));
    }
    const M = 8; // px of sky kept between a planet and unbacked text
    // Read every box before toggling any class, so the toggles don't force a layout per element.
    // Labels use the boxes placed above; a hidden label is never backed.
    const labelOf = new Map<HTMLElement, string>(Object.entries(registry.labels).map(([id, el]) => [el as HTMLElement, id]));
    const states = Array.from(backed, (el) => {
      const own = labelOf.get(el); // a label sits beside its own body by design, but not on its glow
      if (el.style.visibility === "hidden") return false;
      if (onTick.has(el)) return true;
      let b = labelBoxes.get(el);
      if (!b) {
        const r = el.getBoundingClientRect();
        b = { x: r.left - hostRect.left, y: r.top - hostRect.top, w: r.width, h: r.height };
      }
      // Labels already keep 4–6 px off other disks when placed; only a real overlap backs one.
      const m = own ? 4 : M;
      // The Light delay line would run through the clock's figures.
      if (!own && onLight(b)) return true;
      const x0 = b.x - m, y0 = b.y - m, x1 = b.x + b.w + m, y1 = b.y + b.h + m;
      return circles.some((c) => (c.id !== own || c.glow) && Math.hypot(Math.min(Math.max(c.x, x0), x1) - c.x, Math.min(Math.max(c.y, y0), y1) - c.y) < c.r)
        || ring.some((x, i) => i % 2 === 0 && x > x0 && x < x1 && ring[i + 1] > y0 && ring[i + 1] < y1);
    });
    backed.forEach((el, i) => el.classList.toggle("is-backed", states[i]));
  }, 2);
  return null;
}
