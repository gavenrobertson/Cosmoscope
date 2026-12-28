import { useEffect, useRef } from "react";
import { DAY, dayNumber, wall } from "../lib/day";
import { MONTHS, offsetText, offsetWords } from "../lib/format";
import { cssToken, tokenNumber } from "../lib/oklch";
import { glideTo, stopGlide } from "../state/glide";
import { displayTime, getState, offsetPlusDays, setOffset, setState, subscribe, useStore, wallOffset } from "../state/store";

const RULER_KEYS = new Set(["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown", "PageUp", "PageDown", "Home"]);

/** The signature control: one tick per day, at the visitor's midnight. Drag to move time; NOW snaps back. */
export function NowRuler() {
  const ruler = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const offsetBox = useRef<HTMLParagraphElement>(null);
  const offset = useStore((s) => s.offsetMs);
  const layersOpen = useStore((s) => s.sheet === "layers");
  const isNow = offset === 0;
  // During a crossing the clock says how far it has run (Clock.tsx).
  const crossing = useStore((s) => s.crossing !== null);

  useEffect(() => {
    const el = ruler.current!, cv = canvas.current!, ctx = cv.getContext("2d")!, box = offsetBox.current!;
    const ppd = () => (innerWidth >= 768 ? 6 : 5);
    const draw = () => {
      const dpr = Math.min(devicePixelRatio, 2), w = el.clientWidth, h = el.clientHeight;
      if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const now = wall(Date.now()), center = wall(displayTime()), half = w / 2 / ppd() + 1;
      const start = Math.floor(center / DAY - half), today = dayNumber(Date.now());
      const ink = cssToken("--ink"), faint = cssToken("--ink-faint"), accent = cssToken("--accent");
      ctx.font = `11px ${cssToken("--font-mono")}`;
      ctx.textBaseline = "top";
      // While scrubbed the opaque offset box covers the ruler's right end: labels stop at its edge.
      const right = w - 4 - (getState().offsetMs !== 0 ? box.offsetWidth : 0);
      // The needle (2 px at the centre) and the clear space kept either side of it.
      const mid = w / 2, clear = 1 + tokenNumber("--space-1", 4);
      for (let d = start; d <= start + half * 2 + 1; d++) {
        const x = Math.round(w / 2 + ((d * DAY - center) / DAY) * ppd());
        const date = new Date(d * DAY), first = date.getUTCDate() === 1, isToday = d === today;
        const len = isToday ? h * 0.62 : first ? h * 0.5 : h * 0.22;
        ctx.fillStyle = isToday ? accent : first ? ink : faint;
        // Today's tick marks this moment, not midnight. At now the amber needle is that mark, so the
        // tick isn't drawn under it (a canvas tick and the CSS needle land on different pixels).
        if (!isToday) ctx.fillRect(x, h - len, 1, len);
        else if (getState().offsetMs !== 0) ctx.fillRect(Math.round(w / 2 + ((now - center) / DAY) * ppd()) - 1, h - len, 2, len);
        if (first) {
          const label = (date.getUTCMonth() === 0 ? `${MONTHS[0]} ${date.getUTCFullYear()}` : MONTHS[date.getUTCMonth()]).toUpperCase();
          const lw = ctx.measureText(label).width;
          if (x + 4 + lw > right) continue;
          ctx.fillStyle = ink;
          // Never under the needle: a label that would cross it goes left of its tick if that's clear,
          // else it's left out until the ruler moves on.
          if (x + 4 < mid + clear && x + 4 + lw > mid - clear) {
            if (x - 4 - lw >= 0 && x - 4 < mid - clear) { ctx.textAlign = "right"; ctx.fillText(label, x - 4, 6); ctx.textAlign = "left"; }
            continue;
          }
          ctx.fillText(label, x + 4, 6);
        }
      }
    };
    draw();
    const unsub = subscribe(draw);
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    ro.observe(box); // its width follows the offset text
    const tick = window.setInterval(draw, 60000);
    document.fonts.ready.then(draw);

    // One pointer drives the ruler; a second finger or a right click is ignored. A tap (under 6 px of
    // travel) moves the needle to the tapped day, so time can move without dragging (WCAG 2.5.7).
    let drag: { id: number; x: number; start: number; far: boolean; cut: boolean } | null = null;
    // Within one pixel of now counts as now, so a drag back to the start doesn't leave "−0 d 00 h".
    const snapped = (ms: number) => (Math.abs(ms) < DAY / ppd() ? 0 : ms);
    const down = (e: PointerEvent) => {
      if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
      const cut = stopGlide() !== null; // the hand takes over
      drag = { id: e.pointerId, x: e.clientX, start: getState().offsetMs, far: false, cut };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (Math.abs(e.clientX - drag.x) >= 6) drag.far = true;
      setOffset(snapped(drag.start - ((e.clientX - drag.x) / ppd()) * DAY));
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.type === "pointerup" && !drag.far && Math.abs(e.clientX - drag.x) < 6) {
        // Whole days from where the press started: a tap on a tick lands on that day, and a tap
        // within half a tick of the needle changes nothing.
        const r = el.getBoundingClientRect();
        const days = (e.clientX - r.left - r.width / 2) / ppd();
        // Caught mid-glide, the time is part way through a day nobody chose: land on whole days from now.
        glideTo(snapped(drag.cut ? offsetPlusDays(0, Math.round(drag.start / DAY + days)) : offsetPlusDays(drag.start, Math.round(days))));
      }
      drag = null;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      unsub(); ro.disconnect(); window.clearInterval(tick);
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
    };
  }, []);

  function onKey(e: React.KeyboardEvent) {
    if (!RULER_KEYS.has(e.key)) return;
    e.preventDefault();
    // Mid-glide, a key counts from where the time was going.
    const o = stopGlide() ?? getState().offsetMs, step = e.shiftKey ? 30 : 1, on = (days: number) => offsetPlusDays(o, days);
    // Home is now, not the minimum, so there's no End: the +100-year limit isn't a place anyone wants to jump to.
    const map: Record<string, number> = {
      ArrowRight: on(step), ArrowUp: on(step), ArrowLeft: on(-step), ArrowDown: on(-step),
      PageUp: on(365), PageDown: on(-365), Home: 0,
    };
    setOffset(map[e.key]);
  }

  return (
    <section className={`ruler-wrap reveal${isNow ? " is-now" : ""}`} style={{ ["--i" as string]: 3 }} aria-label="Now Ruler" data-obstacle>
      <div
        ref={ruler}
        className="ruler"
        role="slider"
        tabIndex={0}
        aria-label="Time shown"
        aria-describedby="ruler-keys"
        aria-valuemin={-36500}
        aria-valuemax={36500}
        aria-valuenow={Math.round(offset / DAY)}
        aria-valuetext={offsetWords(wallOffset(), displayTime())}
        onKeyDown={onKey}
      >
        <canvas ref={canvas} />
        <span className="needle" aria-hidden="true" />
      </div>
      <p className="visually-hidden" id="ruler-keys">Arrow keys move one day, with Shift 30 days. Page Up and Page Down move a year. Home returns to now.</p>
      <p ref={offsetBox} className="ruler-offset label-mono" aria-hidden="true" hidden={crossing}>{isNow ? "" : offsetText(wallOffset())}</p>
      <button type="button" className="ruler-btn" aria-expanded={layersOpen} onClick={() => setState({ sheet: "layers" })}>Layers</button>
      <button type="button" className="ruler-btn now-btn" onClick={() => glideTo(0)}>Now</button>
    </section>
  );
}
