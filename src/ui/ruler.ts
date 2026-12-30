// What the Now Ruler and the Mars view's sol ruler share: the canvas and its labels, and one pointer that drags or taps.
import { cssToken, tokenNumber } from "../lib/oklch";
import { getState, subscribe } from "../state/store";

export interface Brush {
  ctx: CanvasRenderingContext2D; w: number; h: number;
  ink: string; soft: string; faint: string; accent: string;
  /** A label right of its tick, never under the needle: one that would cross it goes left of the tick if that's clear, else it waits until the ruler moves on. */
  label: (text: string, x: number) => void;
}
export interface Hand {
  /** Pressed: the hand takes over from whatever was moving the clock. */
  press: () => void;
  /** Moved this far from where it was pressed, in px. */
  drag: (dx: number) => void;
  /** Let go within 6 px, this far from the needle: time can move without dragging (WCAG 2.5.7). Null after a drag. */
  release: (fromNeedle: number | null) => void;
}

/** Pixels to a tick: a day in the sky, a sol on Mars. */
export const perTick = () => (innerWidth >= 768 ? 6 : 5);

/** Returns what undoes it, with `draw` to paint it again when what `paint` reads has changed. box is the offset's opaque box over the ruler's right end, shown away from now: labels stop at its edge. */
export function bindRuler(el: HTMLElement, cv: HTMLCanvasElement, box: HTMLElement, paint: (b: Brush) => void, hand: Hand) {
  const ctx = cv.getContext("2d")!;
  const draw = () => {
    const dpr = Math.min(devicePixelRatio, 2), w = el.clientWidth, h = el.clientHeight;
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = `11px ${cssToken("--font-mono")}`;
    ctx.textBaseline = "top";
    const right = w - 4 - (getState().offsetMs !== 0 ? box.offsetWidth : 0);
    // The needle (2 px at the centre) and the clear space kept either side of it.
    const mid = w / 2, clear = 1 + tokenNumber("--space-1", 4), ink = cssToken("--ink");
    let used = -Infinity; // where the last label ended: a label moved left of its tick mustn't run into it
    const label = (text: string, x: number) => {
      const lw = ctx.measureText(text).width;
      if (x + 4 + lw > right) return;
      ctx.fillStyle = ink;
      if (x + 4 < mid + clear && x + 4 + lw > mid - clear) {
        if (x - 4 - lw >= Math.max(0, used + 8) && x - 4 < mid - clear) { ctx.textAlign = "right"; ctx.fillText(text, x - 4, 6); ctx.textAlign = "left"; }
        return;
      }
      ctx.fillText(text, x + 4, 6);
      used = x + 4 + lw;
    };
    paint({ ctx, w, h, ink, soft: cssToken("--ink-soft"), faint: cssToken("--ink-faint"), accent: cssToken("--accent"), label });
  };
  draw();
  const unsub = subscribe(draw);
  const ro = new ResizeObserver(draw);
  ro.observe(el);
  ro.observe(box); // its width follows the offset text
  const tick = window.setInterval(draw, 60000);
  document.fonts.ready.then(draw);

  // One pointer drives the ruler; a second finger or a right click is ignored.
  let held: { id: number; x: number; far: boolean } | null = null;
  const down = (e: PointerEvent) => {
    if (held || (e.pointerType === "mouse" && e.button !== 0)) return;
    held = { id: e.pointerId, x: e.clientX, far: false };
    el.setPointerCapture(e.pointerId);
    hand.press();
  };
  const move = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    if (Math.abs(e.clientX - held.x) >= 6) held.far = true;
    hand.drag(e.clientX - held.x);
  };
  const up = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    const r = el.getBoundingClientRect(), tapped = e.type === "pointerup" && !held.far && Math.abs(e.clientX - held.x) < 6;
    held = null;
    hand.release(tapped ? e.clientX - r.left - r.width / 2 : null);
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  return Object.assign(() => {
    unsub(); ro.disconnect(); window.clearInterval(tick);
    el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
  }, { draw });
}
