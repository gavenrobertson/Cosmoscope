import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Line2, LineGeometry, LineMaterial } from "three-stdlib";
import { lineTimes, stream, tickUnit } from "../lib/light";
import { tokenColor } from "../lib/oklch";
import { inbound } from "../state/arrival";
import { displayTime, getState } from "../state/store";
import { reveal } from "./exposure";
import { motion } from "./motion";
import { registry } from "./registry";
import { pixel, writeTick } from "./ticks";

const POINTS = 160, TICKS = 64, TICK = 7;
/** The pulse: at most this share of the line long as drawn, in this many steps, and this many pixels wide. */
const PULSE = 0.06, PULSE_STEPS = 16, PULSE_WIDTH = 3;
/** The line is worked out again once the clock has moved this many ms: its ticks creep a pixel a second at most. */
const EVERY = 200;

const at: [number, number, number] = [0, 0, 0], end: typeof at = [0, 0, 0];
const dist = (a: typeof at, b: typeof at) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The Light delay layer: the light now on its way from the selected body to Earth, a tick for each minute it left. */
export function Light() {
  const b = useMemo(() => {
    const group = new THREE.Group();
    const lineMat = new THREE.LineBasicMaterial({ color: tokenColor("--scene-orbit"), transparent: true, opacity: 0 });
    const tickMat = new THREE.LineBasicMaterial({ color: tokenColor("--scene-tick"), transparent: true, opacity: 0 });
    const linePos = new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const tickPos = new THREE.BufferAttribute(new Float32Array(TICKS * 6), 3).setUsage(THREE.DynamicDrawUsage);
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", linePos), lineMat);
    const ticks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", tickPos), tickMat);
    const pulseMat = new LineMaterial({ color: tokenColor("--ink").getHex(), linewidth: PULSE_WIDTH, transparent: true, opacity: 0 });
    const pulse = new Line2(new LineGeometry(), pulseMat), pulsePos = new Float32Array((PULSE_STEPS + 1) * 3);
    // They move with the clock, but a bounding sphere is computed once: culling would test where they were.
    for (const o of [line, ticks, pulse]) { o.frustumCulled = false; group.add(o); }
    ticks.geometry.setDrawRange(0, 0);
    group.visible = false;
    return { group, line, lineMat, linePos, ticks, tickMat, tickPos, pulse, pulseMat, pulsePos, marks: [] as { p: THREE.Vector3; along: THREE.Vector3 }[] };
  }, []);
  useEffect(() => {
    registry.lightTicks = b.ticks;
    return () => { registry.lightTicks = null; };
  }, [b]);

  const last = useRef({ id: "", time: -Infinity, view: "", fade: 0, pulse: 0 }).current;
  useFrame(({ camera, size }) => {
    const { selected, layers, crossing } = getState(), t = displayTime(), now = t.getTime();
    const k = motion.reduced ? 1 : 0.08;
    // A new body's line starts from nothing; one that's switched off fades from where it is.
    if (layers.lightDelay && last.id !== selected) { last.id = selected; last.time = -Infinity; last.fade = 0; }
    const s = layers.lightDelay ? stream(selected, t) : null;
    last.fade += ((s ? 1 : 0) - last.fade) * k;
    const seen = reveal.k.value * THREE.MathUtils.smoothstep(inbound.k, 0.7, 1);
    b.group.visible = b.ticks.visible = last.fade * seen > 0.01;
    b.lineMat.opacity = 0.9 * last.fade * seen;
    b.tickMat.opacity = 0.9 * last.fade * seen;
    const cam = camera as THREE.PerspectiveCamera;

    if (s && Math.abs(now - last.time) >= EVERY) {
      last.time = now;
      last.view = "";
      const times = lineTimes(s, t, POINTS), arr = b.linePos.array as Float32Array;
      times.forEach((left, i) => s.at(left, at).forEach((v, j) => { arr[i * 3 + j] = v; }));
      b.linePos.needsUpdate = true;
      b.line.geometry.setDrawRange(0, times.length);
      // On whole minutes of the clock, so each tick stays the same light as it moves.
      const unit = tickUnit(s.sec).sec * 1000;
      b.marks.length = 0;
      for (let left = Math.floor(now / unit) * unit; left > now - s.sec * 1000 && b.marks.length < TICKS; left -= unit) {
        const q = new THREE.Vector3(...s.at(left, at));
        b.marks.push({ p: q, along: new THREE.Vector3(...s.at(left - unit / 50, at)).sub(q) });
      }
    }
    const view = [size.height, cam.fov, ...cam.position.toArray()].join();
    if (b.ticks.visible && view !== last.view) {
      last.view = view;
      const px = pixel(cam, size.height);
      b.marks.forEach((m, i) => writeTick(b.tickPos.array as Float32Array, i * 2, m.p, m.along, cam, px, TICK));
      b.tickPos.needsUpdate = true;
      b.ticks.geometry.setDrawRange(0, b.marks.length * 2);
    }

    // The pulse grows out of the body as it leaves and fades where it lands.
    // Landed, it's still placed once more: from far out the last stretch takes less than a frame.
    const going = !!s && crossing?.phase === "crossing", placed = going || (!!s && crossing?.phase === "arrived");
    last.pulse = going ? 1 : last.pulse * (1 - k);
    b.pulse.visible = last.pulse * seen > 0.01;
    b.pulseMat.opacity = last.pulse * seen;
    if (placed) {
      // As long on the scene's scale all the way: a share of the time instead would stretch it out near the Sun.
      const front = s.at(crossing.left, at).slice() as typeof at, most = PULSE * dist(s.at(now, at), s.at(now - s.sec * 1000, end));
      let tail = Math.min(now, crossing.left + PULSE * 2 * crossing.sec * 1000);
      if (dist(s.at(tail, at), front) > most) {
        let lo = crossing.left;
        for (let i = 0; i < 14; i++) { const mid = (lo + tail) / 2; if (dist(s.at(mid, at), front) > most) tail = mid; else lo = mid; }
      }
      for (let i = 0; i <= PULSE_STEPS; i++) s.at(crossing.left + ((tail - crossing.left) * i) / PULSE_STEPS, at).forEach((v, j) => { b.pulsePos[i * 3 + j] = v; });
      b.pulse.geometry.setPositions(b.pulsePos);
      b.pulseMat.resolution.set(size.width, size.height);
      registry.pulse.fromArray(b.pulsePos);
    }
  });
  return <primitive object={b.group} />;
}
