import { useEffect, useRef } from "react";
import { dayPlain } from "../lib/format";
import { solAt } from "../lib/mars";
import { stopGlide } from "../state/glide";
import { displayTime, getState, setOffset, useStore } from "../state/store";
import { bindRuler, perTick, type Brush } from "../ui/ruler";
import { stopOn, type Stop } from "./ground";
import { agoText } from "./RoverClock";
import { goToOffset, rulerMs, settle, slide, SOL_MS, solsOn } from "./time";
import { useSol } from "./useSol";

/** A label every so many sols. */
const LABELS = 25;
const KEYS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 100, PageDown: -100 };

/** The Now Ruler in sols: a tick a sol from the landing to today, taller where the rover drove. Drag it and the rover goes back along its route. */
export function SolRuler({ stops }: { stops: Stop[] | null }) {
  const ruler = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLParagraphElement>(null);
  const offset = useStore((s) => s.offsetMs), isNow = offset === 0, sol = useSol();

  // The sols it drove on come with the ground, which can arrive while the ruler is being dragged: it's bound once, and only painted again.
  const drove = useRef(new Set<number>()), redraw = useRef(() => {});
  useEffect(() => {
    const paint = ({ ctx, w, h, ink, soft, faint, accent, label }: Brush) => {
      const ppd = perTick(), now = solAt(new Date()), today = Math.floor(now), center = solAt(new Date(Date.now() + rulerMs())), half = w / 2 / ppd + 1;
      for (let d = Math.max(0, Math.floor(center - half)); d <= Math.min(today, center + half); d++) {
        const x = Math.round(w / 2 + (d - center) * ppd), named = d % LABELS === 0;
        // Today's tick is this moment; at now the amber needle is that mark (as in the sky's ruler).
        if (d === today) { if (getState().offsetMs !== 0) { ctx.fillStyle = accent; ctx.fillRect(Math.round(w / 2 + (now - center) * ppd) - 1, h * 0.38, 2, h * 0.62); } continue; }
        const len = named ? h * 0.5 : drove.current.has(d) ? h * 0.32 : h * 0.16;
        ctx.fillStyle = named ? ink : drove.current.has(d) ? soft : faint;
        ctx.fillRect(x, h - len, 1, len);
        if (named) label(d ? `SOL ${d}` : "LANDING", x);
      }
    };
    let from = 0;
    const bound = bindRuler(ruler.current!, canvas.current!, box.current!, paint, {
      press: () => { stopGlide(); from = getState().offsetMs; },
      drag: (dx) => slide(from, from - (dx / perTick()) * SOL_MS),
      // A tap goes to the tick nearest the finger; on the needle it changes nothing.
      release: (px) => {
        settle();
        if (px === null) return;
        const at = solAt(new Date(Date.now() + from)), tick = Math.round(at + px / perTick());
        goToOffset(Math.abs(px) < 3 ? from : solsOn(from, tick - Math.floor(at)));
      },
    });
    redraw.current = bound.draw;
    return bound;
  }, []);
  useEffect(() => { drove.current = new Set(stops?.map((s) => s.sol)); redraw.current(); }, [stops]);

  function onKey(e: React.KeyboardEvent) {
    const by = KEYS[e.key];
    if (!by && e.key !== "Home") return;
    e.preventDefault();
    // Mid-glide, a key counts from where the time was going.
    const o = stopGlide() ?? getState().offsetMs;
    setOffset(by ? solsOn(o, Math.abs(by) === 1 && e.shiftKey ? by * 30 : by) : 0);
  }

  const last = stops && stopOn(stops, sol), drive = last?.sol === sol;
  return (
    <section className={`ruler-wrap${isNow ? " is-now" : ""}`} aria-label="Sol ruler" data-obstacle>
      <div
        ref={ruler}
        className="ruler"
        role="slider"
        tabIndex={0}
        aria-label="Sol shown"
        aria-describedby="ruler-keys"
        aria-valuemin={0}
        aria-valuemax={Math.floor(solAt(new Date()))}
        aria-valuenow={sol}
        aria-valuetext={`Sol ${sol}, ${isNow ? "now" : `${agoText(offset)}, ${dayPlain(displayTime())}`}${drive ? ", drove" : ""}`}
        onKeyDown={onKey}
      >
        <canvas ref={canvas} />
        <span className="needle" aria-hidden="true" />
      </div>
      <p className="visually-hidden" id="ruler-keys">Arrow keys move one sol, a day on Mars, with Shift 30. Page Up and Page Down move 100. Home returns to now.</p>
      <p ref={box} className="ruler-offset label-mono" aria-hidden="true">{isNow ? "" : agoText(offset)}</p>
      <button type="button" className="ruler-btn now-btn" onClick={() => goToOffset(0)}>Now</button>
    </section>
  );
}
