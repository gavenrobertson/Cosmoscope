import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useArrival } from "../state/arrival";
import { cssMs } from "../lib/duration";
import { FullMark, Mark } from "./Mark";
import { useSecondTick } from "./useNow";
import "./loader.css";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86400000;
const TURN = 2 * Math.PI;

/** A point on the dial: `turn` clockwise from the top, r out of 100. */
const at = (turn: number, r: number) => [Math.sin(turn * TURN) * r, -Math.cos(turn * TURN) * r] as const;
const tick = (turn: number, r0: number, r1: number) => {
  const [a, b] = at(turn, r0), [c, d] = at(turn, r1);
  return `M${a.toFixed(3)} ${b.toFixed(3)}L${c.toFixed(3)} ${d.toFixed(3)}`;
};

/** The Now Ruler bent into a year: one tick a day, longer on the 1st, today at the top. */
function yearDial(now: Date) {
  const y = now.getUTCFullYear(), jan1 = Date.UTC(y, 0, 1), days = (Date.UTC(y + 1, 0, 1) - jan1) / DAY;
  const today = Math.floor((now.getTime() - jan1) / DAY);
  let ticks = "";
  const months: { name: string; x: number; y: number }[] = [];
  for (let d = 0; d < days; d++) {
    const turn = (d - today) / days, date = new Date(jan1 + d * DAY), first = date.getUTCDate() === 1;
    if (d !== today) ticks += tick(turn, first ? 91 : 95, 99);
    if (first) { const [x, yy] = at(turn, 86.5); months.push({ name: MONTHS[date.getUTCMonth()], x: 50 + x / 2, y: 50 + yy / 2 }); }
  }
  return { ticks, months };
}
const SECONDS = Array.from({ length: 60 }, (_, s) => tick(s / 60, 79, 81));

const still = () => document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The loading screen: a dial of the year round the running clock, filling as the maps arrive. Then the camera
 * goes through it: the dial flies past, and the clock glides to where the page keeps it (docs/DESIGN.md Motion).
 */
export function Loader() {
  const { phase, progress, left } = useArrival();
  const [gone, setGone] = useState(false);
  const waiting = phase === "loading", away = phase === "arriving" || phase === "settled";
  // The page's own clock and wordmark stay hidden until these have landed on them (loader.css).
  useLayoutEffect(() => {
    if (phase === "idle" || phase === "failed" || gone || left) return;
    document.documentElement.dataset.loader = "";
    return () => { delete document.documentElement.dataset.loader; };
  }, [phase, gone, left]);
  useEffect(() => {
    if (phase !== "settled") return;
    // Long enough for the clock to land and the page's clock to come up under it.
    const t = window.setTimeout(() => setGone(true), still() ? 0 : cssMs("--dur-glide") + cssMs("--dur-reveal"));
    return () => clearTimeout(t);
  }, [phase]);
  if (phase === "failed") return <Failed />;
  if (phase === "idle" || gone || left) return null;
  return <Dial waiting={waiting} away={away} progress={progress} />;
}

function Failed() {
  const [gl] = useState(() => !!document.createElement("canvas").getContext("webgl2"));
  return (
    <div className="loader loader-failed" role="alert">
      <p>Cosmoscope didn&rsquo;t load.{!gl && " It needs WebGL 2, which this browser has turned off or doesn\u2019t support."}</p>
      <button type="button" className="label-mono" onClick={() => location.reload()}>Reload</button>
    </div>
  );
}

function Dial({ waiting, away, progress }: { waiting: boolean; away: boolean; progress: number }) {
  useSecondTick();
  const now = new Date(), [{ ticks, months }] = useState(() => yearDial(now));
  const clock = useRef<HTMLParagraphElement>(null), brand = useRef<HTMLParagraphElement>(null), mark = useRef<HTMLDivElement>(null);
  // When the files are in before the logo has drawn itself, it finishes on the way and the small mark waits for it.
  const [born] = useState(() => performance.now());
  const drawing = useMemo(() => (away ? Math.max(0, cssMs("--dur-glide") - (performance.now() - born)) : 0), [away, born]);

  // The clock, the mark and the wordmark glide to the page's own. The wordmark only moves.
  // The clock grows where the dial had no room for it at full size. The mark shrinks, and its shaded planet gives way
  // to the small mark's plain disc (loader.css).
  useLayoutEffect(() => {
    if (!away || still()) return;
    const pairs = [[clock.current, ".clock .clock-time"], [brand.current, ".masthead .brand-name"], [mark.current, ".masthead .logo-mark"]] as const;
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease").trim();
    const way = (el: HTMLElement, home: Element) => {
      const a = el.getBoundingClientRect(), b = home.getBoundingClientRect();
      return { x: b.left - a.left, y: b.top - a.top, scale: el === brand.current ? 1 : b.height / a.height };
    };
    const glide = cssMs("--dur-glide");
    const go = (el: HTMLElement, to: Keyframe, options: KeyframeAnimationOptions = {}) =>
      el.animate([{ translate: "0 0", ...("scale" in to && { scale: 1 }) }, to], { duration: glide, easing, fill: "both", ...options });
    const glides: Animation[] = [];
    let word = 0; // how far the wordmark goes sideways
    for (const [el, page] of pairs) {
      const home = document.querySelector(page);
      if (!el || !home) continue;
      const { x, y, scale } = way(el, home);
      if (el !== mark.current) { glides.push(go(el, { translate: `${x}px ${y}px`, scale })); word = x; continue; }
      // The mark starts above the wordmark and ends at its left. It shrinks and moves left early on, so the two
      // never cross, and goes straight to its own height, so it never leaves the screen.
      glides.push(
        go(el, { translate: `${word}px ${y}px` }),
        go(el, { translate: `${x - word}px 0` }, { duration: glide * 0.6, composite: "add" }),
        el.animate([{ scale: 1 }, { scale }], { duration: glide * 0.6, easing, fill: "both" }),
      );
    }
    // Browsers drop a finished animation once another covers the same property, even one that only adds to it:
    // without this the mark would jump back to the middle as it lands.
    glides.forEach((g) => g.persist());
    // A new window size moves the page's own: these go straight to where they are now.
    const place = () => {
      glides.forEach((g) => g.cancel());
      for (const [el, page] of pairs) {
        const home = document.querySelector(page);
        if (!el || !home) continue;
        el.style.translate = el.style.scale = "none";
        const { x, y, scale } = way(el, home);
        el.style.translate = `${x}px ${y}px`;
        el.style.scale = `${scale}`;
      }
    };
    addEventListener("resize", place);
    return () => { removeEventListener("resize", place); glides.forEach((g) => g.cancel()); };
  }, [away]);

  const pct = Math.round(progress * 100);
  return (
    <div className={`loader${away ? " is-away" : ""}`}>
      <div className="loader-sky" />
      <div className="dial" aria-hidden="true">
        <svg className="dial-year" viewBox="-100 -100 200 200">
          <path className="dial-ticks" d={ticks} />
          <path className="dial-ticks dial-lit" d={ticks} style={{ ["--p" as string]: progress }} />
          <path className="dial-today" d={tick(0, 88, 99)} />
        </svg>
        <div className="dial-months">
          {months.map((m) => <span key={m.name} className="label-mono" style={{ left: `${m.x}%`, top: `${m.y}%` }}>{m.name}</span>)}
        </div>
        <svg className="dial-seconds" viewBox="-100 -100 200 200">
          <path d={SECONDS.slice(now.getUTCSeconds() + 1).join("")} />
          <path className="is-past" d={SECONDS.slice(0, now.getUTCSeconds() + 1).join("")} />
        </svg>
      </div>
      <div ref={mark} className="loader-mark" style={{ ["--drawing" as string]: `${drawing}ms` }}><FullMark /><Mark /></div>
      <p ref={brand} className="loader-brand brand" aria-hidden="true">Cosmoscope</p>
      <p ref={clock} className="loader-clock clock-time" aria-hidden="true">{now.toISOString().slice(11, 19)}</p>
      <p className="loader-status label-mono" role="progressbar" aria-label="Loading planet maps" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-hidden={!waiting}>
        Loading<span className="loader-what"> planet maps</span> <span className="loader-pct">{pct} %</span>
      </p>
    </div>
  );
}
