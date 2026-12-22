import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useArrival } from "../state/arrival";
import { cssMs } from "../lib/duration";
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
  const clock = useRef<HTMLParagraphElement>(null), brand = useRef<HTMLParagraphElement>(null);

  // The clock and the wordmark glide to the page's own. Same type and size there, so they only move.
  useLayoutEffect(() => {
    if (!away || still()) return;
    const pairs = [[clock.current, ".clock .clock-time"], [brand.current, ".masthead .brand"]] as const;
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease").trim();
    const glides = pairs.map(([el, page]) => {
      const home = document.querySelector(page);
      if (!el || !home) return null;
      const a = el.getBoundingClientRect(), b = home.getBoundingClientRect();
      return el.animate(
        [{ translate: "0 0" }, { translate: `${b.left - a.left}px ${b.top - a.top}px` }],
        { duration: cssMs("--dur-glide"), easing, fill: "forwards" },
      );
    });
    // A new window size moves the page's own: these go straight to where they are now.
    const place = () => pairs.forEach(([el, page], i) => {
      const home = document.querySelector(page);
      if (!el || !home) return;
      glides[i]?.cancel();
      el.style.translate = "none";
      const a = el.getBoundingClientRect(), b = home.getBoundingClientRect();
      el.style.translate = `${b.left - a.left}px ${b.top - a.top}px`;
    });
    addEventListener("resize", place);
    return () => { removeEventListener("resize", place); glides.forEach((g) => g?.cancel()); };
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
      <p ref={brand} className="loader-brand brand" aria-hidden="true">Cosmoscope</p>
      <p ref={clock} className="loader-clock clock-time" aria-hidden="true">{now.toISOString().slice(11, 19)}</p>
      <p className="loader-status label-mono" role="progressbar" aria-label="Loading planet maps" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-hidden={!waiting}>
        Loading<span className="loader-what"> planet maps</span> <span className="loader-pct">{pct} %</span>
      </p>
    </div>
  );
}
