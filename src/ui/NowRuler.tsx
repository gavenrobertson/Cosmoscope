import { useEffect, useRef } from "react";
import { DAY, dayNumber, wall } from "../lib/day";
import { MONTHS, offsetText, offsetWords } from "../lib/format";
import { glideTo, stopGlide } from "../state/glide";
import { displayTime, getState, offsetPlusDays, setOffset, setState, useStore, wallOffset } from "../state/store";
import { bindRuler, perTick, type Brush } from "./ruler";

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
    const now = () => getState().offsetMs === 0;
    const paint = ({ ctx, w, h, ink, faint, accent, label }: Brush) => {
      const ppd = perTick(), at = wall(Date.now()), center = wall(displayTime()), half = w / 2 / ppd + 1;
      const start = Math.floor(center / DAY - half), today = dayNumber(Date.now());
      for (let d = start; d <= start + half * 2 + 1; d++) {
        const x = Math.round(w / 2 + ((d * DAY - center) / DAY) * ppd);
        const date = new Date(d * DAY), first = date.getUTCDate() === 1, isToday = d === today;
        const len = isToday ? h * 0.62 : first ? h * 0.5 : h * 0.22;
        ctx.fillStyle = isToday ? accent : first ? ink : faint;
        // Today's tick marks this moment, not midnight. At now the amber needle is that mark, so the
        // tick isn't drawn under it (a canvas tick and the CSS needle land on different pixels).
        if (!isToday) ctx.fillRect(x, h - len, 1, len);
        else if (!now()) ctx.fillRect(Math.round(w / 2 + ((at - center) / DAY) * ppd) - 1, h - len, 2, len);
        if (first) label((date.getUTCMonth() === 0 ? `${MONTHS[0]} ${date.getUTCFullYear()}` : MONTHS[date.getUTCMonth()]).toUpperCase(), x);
      }
    };
    // Within one pixel of now counts as now, so a drag back to the start doesn't leave "−0 d 00 h".
    const snapped = (ms: number) => (Math.abs(ms) < DAY / perTick() ? 0 : ms);
    let start = 0, cut = false;
    return bindRuler(ruler.current!, canvas.current!, offsetBox.current!, paint, {
      press: () => { cut = stopGlide() !== null; start = getState().offsetMs; },
      drag: (dx) => setOffset(snapped(start - (dx / perTick()) * DAY)),
      // A tap moves the needle by whole days from where the press started: a tap on a tick lands on that day, and a tap
      // within half a tick of the needle changes nothing. Caught mid-glide, the time is part way through a day nobody
      // chose: land on whole days from now.
      release: (px) => {
        if (px === null) return;
        const days = px / perTick();
        glideTo(snapped(cut ? offsetPlusDays(0, Math.round(start / DAY + days)) : offsetPlusDays(start, Math.round(days))));
      },
    });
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
