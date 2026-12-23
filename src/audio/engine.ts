// Plays the selected body's sound loop, crossfading as the selection changes, with a whoosh on
// each fly-in. Silent until the visitor turns sound on; browsers allow audio only after a gesture,
// so a remembered "on" waits for the first click, tap or key press of the visit.
import { isCraft, type BodyId, type TargetId } from "../lib/astro";
import { getState, setState, subscribe } from "../state/store";
import { renderBody, renderWhoosh } from "./recipes";

const KEY = "cosmoscope.sound"; // read at startup by src/state/store.ts
const FADE = 1.2;
const LEVEL = 0.5;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let current: { id: BodyId; src: AudioBufferSourceNode; gain: GainNode } | null = null;
let playing: TargetId | null = null;
const loops = new Map<BodyId, Promise<AudioBuffer>>();
let whoosh: Promise<AudioBuffer> | null = null;

function ensureContext() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = LEVEL;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

// Kept for the visit (about 6 MB a body, 55 MB for all nine); a failed render is dropped, so the next selection tries again.
const loopFor = (id: BodyId) => {
  if (!loops.has(id)) loops.set(id, renderBody(id, ensureContext().sampleRate).catch((e) => { loops.delete(id); throw e; }));
  return loops.get(id)!;
};

async function play(id: TargetId, withWhoosh: boolean) {
  const c = ensureContext();
  playing = id;
  if (withWhoosh) {
    whoosh ??= renderWhoosh(c.sampleRate).catch((e) => { whoosh = null; throw e; });
    whoosh.then((buf) => {
      if (!getState().sound || !master) return;
      const s = c.createBufferSource(); s.buffer = buf; s.connect(master); s.start();
    }, () => { /* no whoosh this flight; the next one retries */ });
  }
  // A spacecraft has no sound of its own: the whoosh, then quiet.
  if (isCraft(id)) { stopCurrent(c.currentTime); return; }
  let buf: AudioBuffer;
  try { buf = await loopFor(id); } catch (e) {
    if (playing === id) playing = null; // silent this time; selecting it again retries
    console.warn(`Sound for ${id} failed to render`, e);
    return;
  }
  if (playing !== id || !getState().sound || !master) return; // superseded while rendering
  const now = c.currentTime;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(1, now + FADE);
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
  src.connect(gain).connect(master);
  src.start(now, Math.random() * buf.duration);
  stopCurrent(now);
  current = { id, src, gain };
}

function stopCurrent(now: number) {
  if (!current) return;
  const { src, gain } = current;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + FADE);
  src.stop(now + FADE + 0.05);
  current = null;
}

/** Turn sound on or off. Call it from the click that asked for it, so the browser allows audio. */
export function setSound(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode: not remembered */ }
  setState({ sound: on });
  if (on) void play(getState().selected, false);
  else if (ctx) { stopCurrent(ctx.currentTime); playing = null; }
}

/** Wire the engine to the app state once, at startup. */
export function startSound() {
  let last = getState();
  subscribe(() => {
    const s = getState();
    if (s.sound && ctx && (s.selected !== last.selected || s.flight.id !== last.flight.id) && s.selected !== playing) void play(s.selected, s.flight.id !== last.flight.id);
    last = s;
  });
  // A remembered "on" starts at the first gesture of the visit.
  if (getState().sound) {
    const unlock = () => {
      removeEventListener("pointerdown", unlock); removeEventListener("keydown", unlock);
      if (getState().sound && !playing) void play(getState().selected, false);
    };
    addEventListener("pointerdown", unlock); addEventListener("keydown", unlock);
  }
  // Quiet in a background tab.
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (getState().sound) void ctx.resume();
  });
}
