import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createBody, createSky } from "./bodies.js";
import { BODIES, scenePos, readout } from "./astro.js";
import { oklchToColor } from "./oklch.js";

import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource/commit-mono/400.css";
import "@fontsource/barlow-condensed/300.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/martian-mono/400.css";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "./styles/base.css";
import "./styles/a-almanac.css";
import "./styles/b-clock.css";
import "./styles/c-plate.css";

const root = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DAY = 86400000;

const token = (n) => getComputedStyle(root).getPropertyValue(n).trim();
const tokenColor = (n) => oklchToColor(token(n));

// ---------- state ----------
let offsetMs = 0;
let selected = "Mars";
let following = false;
let lastSecond = -1;
let lastDay = null;
let lastPosTime = 0;
const displayTime = () => new Date(Date.now() + offsetMs);

// ---------- three.js scene ----------
const host = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 1.2;
controls.maxDistance = 600;

// Almost no ambient: night sides stay dark, as they are.
const ambient = new THREE.AmbientLight(0xffffff, 0.04);
scene.add(ambient);
const sunLight = new THREE.PointLight(0xfff4e8, 3.2, 0, 0);
scene.add(sunLight);

// Stars: fixed points on a far sphere, no glow.
const starGeo = new THREE.BufferGeometry();
{
  const n = 1400, p = new Float32Array(n * 3);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    p.set([900 * s * Math.cos(t), 900 * u, 900 * s * Math.sin(t)], i * 3);
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(p, 3));
}
const starMat = new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false });
const starPoints = new THREE.Points(starGeo, starMat);
scene.add(starPoints);
const sky = createSky();
scene.add(sky);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const orbitMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 });
const tickMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 });
const nodes = {};

for (const b of BODIES) {
  const view = createBody(b);
  const group = view.group;
  scene.add(group);

  let orbit = null, ticks = null;
  if (b.period) {
    // Orbit path: sample the real orbit over one period starting today.
    const pts = [];
    const t0 = Date.now();
    const n = 240;
    for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(...scenePos(b.id, new Date(t0 + (i / n) * b.period * DAY))));
    orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
    scene.add(orbit);
    ticks = new THREE.LineSegments(new THREE.BufferGeometry(), tickMat);
    scene.add(ticks);
  }
  nodes[b.id] = { ...b, ...view, orbit, ticks, pos: new THREE.Vector3() };
}

// Day ticks: one tick per day, 30 days either side of the shown day.
// Tick spacing shows speed: Mercury's spread out, Neptune's pile up.
function rebuildTicks(date) {
  const day0 = Math.floor(date.getTime() / DAY) * DAY;
  for (const b of BODIES) {
    if (!b.period) continue;
    const arr = [];
    for (let d = -30; d <= 30; d++) {
      const [x, y, z] = scenePos(b.id, new Date(day0 + d * DAY));
      const r = Math.hypot(x, z) || 1;
      const len = d === 0 ? 0.55 : d % 10 === 0 ? 0.38 : 0.22;
      const ux = x / r, uz = z / r;
      arr.push(x - ux * len, y, z - uz * len, x + ux * len, y, z + uz * len);
    }
    nodes[b.id].ticks.geometry.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
  }
}

function updatePositions(date) {
  for (const b of BODIES) {
    const p = scenePos(b.id, date);
    nodes[b.id].pos.set(...p);
    nodes[b.id].group.position.set(...p);
    nodes[b.id].setTime(date);
  }
}

function applyTheme() {
  scene.background = tokenColor("--space");
  starMat.color = tokenColor("--star");
  orbitMat.color = tokenColor("--orbit");
  tickMat.color = tokenColor("--tick");
  const flat = token("--body-flat"); // set only in the plate negative
  const flatColor = flat ? oklchToColor(flat) : null;
  for (const b of BODIES) nodes[b.id].setFlat(!!flat, flatColor);
  sky.visible = !flat;
  starPoints.visible = !!flat;
  bloom.strength = flat ? 0 : 0.85;
  ambient.intensity = flat ? 1 : 0.04;
}

// ---------- camera framing ----------
function frameHome(instant) {
  const aspect = camera.aspect;
  const R = parseFloat(token("--scene-frame")) || 25;
  const dist = R / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(aspect, 1.25)) * 1.05;
  const dir = new THREE.Vector3(0.35, 0.82, 0.95).normalize();
  flyTo(new THREE.Vector3(0, 0, 0), dir.multiplyScalar(dist), instant);
}

let fly = null;
function flyTo(target, camOffset, instant) {
  const toPos = target.clone().add(camOffset);
  if (instant || reduceMotion) {
    controls.target.copy(target);
    camera.position.copy(toPos);
    fly = null;
    return;
  }
  fly = { t0: performance.now(), dur: 1400, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target, toP: toPos };
}

function selectBody(id, travel, instant = false) {
  selected = id;
  for (const li of document.querySelectorAll("#body-list button")) li.setAttribute("aria-pressed", String(li.dataset.id === id));
  if (travel) {
    const n = nodes[id];
    if (id === "Sun") { following = false; frameHome(instant); }
    else {
      following = true;
      const dir = camera.position.clone().sub(controls.target).normalize();
      dir.y = Math.max(dir.y, 0.35); dir.normalize();
      // Portrait screens need more distance to fit the body across the width.
      const fit = Math.min(1, camera.aspect * 1.6);
      flyTo(n.pos.clone(), dir.multiplyScalar((n.radius * (n.ring ? 7 : 5) + 0.5) / fit), instant);
    }
  }
  updateReadouts(true);
}

// ---------- labels ----------
const labelHost = document.getElementById("labels");
const mark = document.getElementById("mark");
const labelEls = {};
for (const b of BODIES) {
  const el = document.createElement("div");
  el.className = "label";
  el.innerHTML = `<span class="label-name">${b.id}</span><span class="label-val"></span>`;
  labelHost.appendChild(el);
  labelEls[b.id] = el;
}

const tmp = new THREE.Vector3();
function project(v) {
  tmp.copy(v).project(camera);
  const w = host.clientWidth, h = host.clientHeight;
  return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, behind: tmp.z > 1 };
}

const camUp = new THREE.Vector3();
function projectedRadius(id, p) {
  camUp.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(nodes[id].radius).add(nodes[id].pos);
  const e = project(camUp);
  return Math.hypot(e.x - p.x, e.y - p.y);
}

const obstacles = [".masthead .brand", ".masthead .source", ".body-panel", ".clock", ".plate-toggle"].map((q) => document.querySelector(q));

const PRIORITY = ["Sun", "Earth", "Mars", "Jupiter", "Saturn", "Venus", "Mercury", "Uranus", "Neptune"];
function updateLabels() {
  // Overlay UI counts as already-placed, so labels never sit under a panel.
  const hostRect = host.getBoundingClientRect();
  const s = project(nodes[selected].pos);
  const r = Math.max(14, projectedRadius(selected, s) + 8);
  mark.style.visibility = s.behind ? "hidden" : "visible";
  mark.style.width = mark.style.height = `${Math.round(r * 2)}px`;
  mark.style.transform = `translate(${Math.round(s.x - r)}px, ${Math.round(s.y - r)}px)`;
  const placed = [{ x: s.x - r, y: s.y - r, w: r * 2, h: r * 2 }, ...obstacles.map((el) => {
    const b = el.getBoundingClientRect();
    return { x: b.left - hostRect.left, y: b.top - hostRect.top, w: b.width, h: b.height };
  }).filter((q) => q.w && q.h)];
  const order = [selected, ...PRIORITY.filter((p) => p !== selected)];
  for (const id of order) {
    const el = labelEls[id];
    const p = project(nodes[id].pos);
    const pr = projectedRadius(id, p);
    const gap = id === selected ? r * 0.75 + 4 : Math.max(10, pr * 0.75 + 8);
    const w = el.offsetWidth || 80, h = el.offsetHeight || 16;
    const W = host.clientWidth, H = host.clientHeight;
    const hits = (b) => placed.some((q, i) => !(i === 0 && id === selected) && b.x < q.x + q.w + 6 && b.x + b.w + 6 > q.x && b.y < q.y + q.h + 4 && b.y + b.h + 4 > q.y);
    const fits = (b) => b.x >= 4 && b.y >= 0 && b.x + b.w <= W - 4 && b.y + b.h <= H;
    // Try right of the body first, then flip to the left.
    let box = { x: p.x + gap, y: p.y - h - gap, w, h };
    if (!fits(box) || hits(box)) box = { x: p.x - gap - w, y: p.y - h - gap, w, h };
    el.classList.toggle("is-left", box.x < p.x);
    const show = !p.behind && fits(box) && !hits(box);
    el.style.visibility = show ? "visible" : "hidden";
    if (!show) el.style.transform = "translate(0, 0)";
    if (show) {
      el.style.transform = `translate(${Math.round(box.x)}px, ${Math.round(box.y)}px)`;
      el.classList.toggle("is-selected", id === selected);
      placed.push(box);
    }
  }
}

// ---------- formatting ----------
const pad = (n) => String(n).padStart(2, "0");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hms = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
const dateLine = (d) => `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()} · UTC`;
function fmtKm(km) {
  if (km >= 1e9) return `${(km / 1e9).toFixed(2)} billion km`;
  return `${(km / 1e6).toFixed(1)} million km`;
}
function fmtKmShort(km) { return km >= 1e9 ? `${(km / 1e9).toFixed(2)} B km` : `${(km / 1e6).toFixed(1)} M km`; }
function fmtLight(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  if (h) return `${h} h ${m} min`;
  return `${m} min ${pad(sec)} s`;
}
function fmtOffset(ms) {
  if (Math.abs(ms) < 1000) return "Now";
  const sign = ms > 0 ? "+" : "−";
  const a = Math.abs(ms), d = Math.floor(a / DAY), h = Math.floor((a % DAY) / 3600000);
  return `${sign}${d} d ${pad(h)} h`;
}
const fmtRA = (h) => `${Math.floor(h)}h ${pad(Math.floor((h % 1) * 60))}m`;
const fmtDec = (d) => `${d < 0 ? "−" : "+"}${Math.floor(Math.abs(d))}° ${pad(Math.floor((Math.abs(d) % 1) * 60))}′`;

// ---------- readouts ----------
const elMain = document.querySelector("#headline .hl-main");
const elSub = document.querySelector("#headline .hl-sub");
const elReadouts = document.getElementById("readouts");
const elName = document.getElementById("body-name");
const tbody = document.querySelector("#ephemeris tbody");
let lastReadout = 0;

function updateReadouts(force) {
  const now = performance.now();
  if (!force && now - lastReadout < 250) return;
  lastReadout = now;
  const t = displayTime();
  const r = readout(selected, t);
  elName.textContent = selected;
  let main, sub;
  if (selected === "Sun") { main = `The Sun you see is ${Math.round(r.lightSec / 60)} minutes old.`; sub = `It is ${fmtKm(r.km)} away.`; }
  else if (selected === "Earth") { main = "You are here."; sub = `Earth is ${fmtKm(r.km)} from the Sun.`; }
  else { main = `${selected} is ${fmtKm(r.km)} away.`; sub = `Its light left ${fmtLight(r.lightSec)} ago.`; }
  elMain.textContent = main;
  elSub.textContent = sub;
  const rate = r.rateKms;
  const rows = [
    [selected === "Earth" ? "From Sun" : "From Earth", fmtKmShort(r.km)],
    ["Light time", fmtLight(r.lightSec)],
    [rate < 0 ? "Closing" : "Receding", `${Math.abs(rate).toFixed(1)} km/s`],
  ];
  elReadouts.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  // Almanac table: one row per day, the real today marked.
  const today = Math.floor(Date.now() / DAY);
  const base = Math.floor(t.getTime() / DAY) * DAY + (t.getTime() % DAY);
  let html = "";
  for (let d = -3; d <= 3; d++) {
    const dt = new Date(base + d * DAY);
    const rr = readout(selected, dt);
    const isToday = Math.floor(dt.getTime() / DAY) === today;
    const ra = rr.ra == null ? "—" : fmtRA(rr.ra);
    const dec = rr.dec == null ? "—" : fmtDec(rr.dec);
    html += `<tr${isToday ? ' class="is-today"' : ""}><th scope="row">${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}</th><td>${ra}</td><td>${dec}</td><td>${rr.au.toFixed(4)}</td></tr>`;
  }
  tbody.innerHTML = html;
}

// ---------- body list ----------
const list = document.getElementById("body-list");
for (const b of BODIES) {
  const li = document.createElement("li");
  li.innerHTML = `<button type="button" data-id="${b.id}" aria-pressed="${b.id === selected}">${b.id}</button>`;
  list.appendChild(li);
}
list.addEventListener("click", (e) => {
  const id = e.target.closest("button")?.dataset.id;
  if (id) selectBody(id, true);
});

// Tap a planet in the scene: nearest projected body within 32 px.
let down = null;
renderer.domElement.addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener("pointerup", (e) => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
  const rect = host.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  let best = null, bestD = 32;
  for (const b of BODIES) {
    const p = project(nodes[b.id].pos);
    const d = Math.hypot(p.x - x, p.y - y);
    if (!p.behind && d < bestD) { best = b.id; bestD = d; }
  }
  if (best) selectBody(best, true);
});

// ---------- Now Ruler ----------
const ruler = document.getElementById("ruler");
const rc = document.getElementById("ruler-canvas");
const rctx = rc.getContext("2d");
const elOffset = document.getElementById("ruler-offset");
const pxPerDay = () => (innerWidth >= 768 ? 6 : 5);

function drawRuler() {
  const dpr = Math.min(devicePixelRatio, 2);
  const w = ruler.clientWidth, h = ruler.clientHeight;
  if (rc.width !== w * dpr || rc.height !== h * dpr) { rc.width = w * dpr; rc.height = h * dpr; }
  rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  rctx.clearRect(0, 0, w, h);
  const ppd = pxPerDay();
  const centerMs = Date.now() + offsetMs;
  const half = w / 2 / ppd + 1;
  const startDay = Math.floor(centerMs / DAY - half);
  const ink = token("--ruler-ink"), soft = token("--ruler-soft"), accent = token("--accent");
  rctx.font = `11px ${token("--font-mono")}`;
  rctx.textBaseline = "top";
  const realToday = Math.floor(Date.now() / DAY);
  for (let d = startDay; d <= startDay + half * 2 + 1; d++) {
    const x = w / 2 + ((d * DAY - centerMs) / DAY) * ppd;
    const date = new Date(d * DAY);
    const first = date.getUTCDate() === 1;
    const isToday = d === realToday;
    const len = isToday ? h * 0.62 : first ? h * 0.5 : h * 0.22;
    rctx.fillStyle = isToday ? accent : first ? ink : soft;
    rctx.fillRect(Math.round(x), h - len, isToday ? 2 : 1, len);
    if (first) {
      const label = date.getUTCMonth() === 0 ? `${MON[0]} ${date.getUTCFullYear()}` : MON[date.getUTCMonth()];
      rctx.fillStyle = ink;
      if (x + 4 + rctx.measureText(label).width > w - 4) continue;
      rctx.fillText(token("--ruler-case") === "upper" ? label.toUpperCase() : label, Math.round(x) + 4, 6);
    }
  }
  const days = offsetMs / DAY;
  ruler.setAttribute("aria-valuenow", String(Math.round(days)));
  ruler.setAttribute("aria-valuetext", fmtOffset(offsetMs));
}

function setOffset(ms) {
  offsetMs = Math.max(-36500 * DAY, Math.min(36500 * DAY, ms));
  const isNow = Math.abs(offsetMs) < 1000;
  if (isNow) offsetMs = 0;
  root.dataset.now = String(isNow);
  elOffset.textContent = fmtOffset(offsetMs);
  document.getElementById("clock-state").textContent = isNow ? "Now" : `${fmtOffset(offsetMs)} from now`;
  drawRuler();
  tick(true);
}

let drag = null;
ruler.addEventListener("pointerdown", (e) => {
  drag = { x: e.clientX, start: offsetMs };
  ruler.setPointerCapture(e.pointerId);
});
ruler.addEventListener("pointermove", (e) => {
  if (!drag) return;
  setOffset(drag.start - ((e.clientX - drag.x) / pxPerDay()) * DAY);
});
ruler.addEventListener("pointerup", () => (drag = null));
ruler.addEventListener("pointercancel", () => (drag = null));
ruler.addEventListener("keydown", (e) => {
  const step = e.shiftKey ? 30 : 1;
  if (e.key === "ArrowRight") setOffset(offsetMs + step * DAY);
  else if (e.key === "ArrowLeft") setOffset(offsetMs - step * DAY);
  else if (e.key === "PageUp") setOffset(offsetMs + 365 * DAY);
  else if (e.key === "PageDown") setOffset(offsetMs - 365 * DAY);
  else if (e.key === "Home") setOffset(0);
  else return;
  e.preventDefault();
});
document.getElementById("now-btn").addEventListener("click", () => setOffset(0));

// ---------- plate negative/positive (variant C) ----------
const plateBtn = document.getElementById("plate-toggle");
plateBtn.addEventListener("click", () => {
  const positive = root.dataset.plate !== "positive";
  root.dataset.plate = positive ? "positive" : "negative";
  plateBtn.setAttribute("aria-pressed", String(positive));
  plateBtn.textContent = positive ? "Negative" : "Positive";
  applyTheme();
  drawRuler();
});

// ---------- loop ----------
const elTime = document.getElementById("clock-time");
const elDate = document.getElementById("clock-date");
const elSource = document.getElementById("source-line");

function tick(force) {
  const t = displayTime();
  const sec = Math.floor(t.getTime() / 1000);
  if (force || sec !== lastSecond) {
    lastSecond = sec;
    elTime.textContent = hms(t);
    elDate.textContent = dateLine(t);
    elSource.textContent = `Computed ${hms(new Date())} UTC`;
    if (!drag) drawRuler();
  }
  if (force || Math.abs(t.getTime() - lastPosTime) >= 1000) {
    lastPosTime = t.getTime();
    updatePositions(t);
    const day = Math.floor(t.getTime() / DAY);
    if (day !== lastDay) { lastDay = day; rebuildTicks(t); }
    updateReadouts(force);
  }
}

const prevTarget = new THREE.Vector3();
function frame(now) {
  tick(false);
  if (fly) {
    const k = Math.min(1, (now - fly.t0) / fly.dur);
    const e = 1 - Math.pow(1 - k, 3);
    controls.target.lerpVectors(fly.fromT, following ? nodes[selected].pos : fly.toT, e);
    camera.position.lerpVectors(fly.fromP, fly.toP, e);
    if (k >= 1) fly = null;
  } else if (following) {
    // Keep the selected planet centered while time moves.
    prevTarget.copy(controls.target);
    controls.target.copy(nodes[selected].pos);
    camera.position.add(controls.target.clone().sub(prevTarget));
  }
  controls.update();
  // Close to a body, its own orbit line and day ticks would cut across the view.
  for (const b of BODIES) {
    const n = nodes[b.id];
    if (!n.ticks) continue;
    const near = camera.position.distanceTo(n.pos) < n.radius * 30;
    n.ticks.visible = n.orbit.visible = !near;
  }
  // The sky sphere is centered on the camera: stars are at infinity.
  sky.matrix.setPosition(camera.position);
  composer.render();
  updateLabels();
  for (const b of BODIES) {
    if (b.id === selected || b.id === "Sun" || b.id === "Earth") {
      const r = readoutCache(b.id);
      labelEls[b.id].querySelector(".label-val").textContent = r;
    }
  }
  requestAnimationFrame(frame);
}

const labelCache = {};
function readoutCache(id) {
  const key = `${id}:${lastSecond}`;
  if (labelCache[id]?.key === key) return labelCache[id].v;
  const r = readout(id, displayTime());
  const v = id === "Earth" ? "You are here" : fmtKmShort(r.km);
  labelCache[id] = { key, v };
  return v;
}

function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(Math.min(devicePixelRatio, 2));
  composer.setSize(w, h);
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  camera.aspect = w / h;
  // Shift the scene's center into the space the overlay UI leaves free.
  const sx = parseFloat(token("--scene-shift-x")) || 0, sy = parseFloat(token("--scene-shift-y")) || 0;
  if (sx || sy) camera.setViewOffset(w, h, sx * w, sy * h, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  drawRuler();
}
new ResizeObserver(resize).observe(host);

// ---------- boot ----------
document.fonts.ready.then(drawRuler);
applyTheme();
resize();
setOffset(0);
selectBody(selected, false);
frameHome(true);
// ?focus=Earth opens close to a body (for screenshots and links).
const focus = new URLSearchParams(location.search).get("focus");
if (focus && nodes[focus]) { updatePositions(displayTime()); selectBody(focus, true, true); }
requestAnimationFrame(frame);
