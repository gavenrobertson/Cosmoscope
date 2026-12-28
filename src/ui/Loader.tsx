import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fileIn, useArrival } from "../state/arrival";
import { cssMs } from "../lib/duration";
import { ClockDate, ClockUtc, Digits } from "./Digits";
import { useSecondTick } from "./useNow";
import "./mark.css";
import "./loader.css";

declare global { interface Window { dawn?: () => void; dawning?: Promise<void>[] } }

const root = document.documentElement;
/** The still part, in index.html: Earth and the logo. This module adds the clock, moves the light, and ends it. */
const screen = document.getElementById("loader")!;
const still = () => root.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The loading screen: Earth where the Sun is about to rise, and daylight crossing it as the files arrive. Then Earth
 * drops away and the clock glides to where the page keeps it (docs/DESIGN.md Motion).
 */
export function Loader() {
  const { phase, progress, left } = useArrival();
  const [gone, setGone] = useState(false);
  const waiting = phase === "loading", away = phase === "arriving" || phase === "settled";
  const shown = phase !== "idle" && phase !== "failed" && !gone && !left;
  // The page's own clock and logo stay hidden until these have landed on them (loader.css).
  useLayoutEffect(() => {
    if (!shown) { root.dataset.noLoader = ""; return; }
    delete root.dataset.noLoader;
    root.dataset.loader = "";
    if (!root.style.getPropertyValue("--night-wide")) window.dawn?.(); // the visit began on the Mars view
    window.dawning?.forEach((picture, i) => picture.then(() => fileIn(i ? "dawn/day" : "dawn/night")));
    return () => { delete root.dataset.loader; };
  }, [shown]);
  useLayoutEffect(() => { screen.style.setProperty("--p", String(progress)); }, [progress]);
  useLayoutEffect(() => { screen.classList.toggle("is-away", away); }, [away]);
  useEffect(() => {
    if (phase !== "settled") return;
    // Long enough for the clock to land and the page's clock to come up under it.
    const t = window.setTimeout(() => setGone(true), still() ? 0 : cssMs("--dur-glide") + cssMs("--dur-reveal"));
    return () => clearTimeout(t);
  }, [phase]);
  if (phase === "failed") return <Failed />;
  return shown ? createPortal(<Now waiting={waiting} away={away} progress={progress} />, screen) : null;
}

function Failed() {
  const [gl] = useState(() => !!document.createElement("canvas").getContext("webgl2"));
  return (
    <div className="loader-failed" role="alert">
      <p>Cosmoscope didn&rsquo;t load.{!gl && " It needs WebGL 2, which this browser has turned off or doesn\u2019t support."}</p>
      <button type="button" className="label-mono" onClick={() => location.reload()}>Reload</button>
    </div>
  );
}

/** The page's clock block (Clock.tsx), its state line saying what's loading, then "Now". */
function Now({ waiting, away, progress }: { waiting: boolean; away: boolean; progress: number }) {
  useSecondTick();
  const now = new Date(), block = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = block.current, home = document.querySelector(".clock");
    if (!away || !el || !home || still()) return;
    const way = () => { const a = el.getBoundingClientRect(), b = home.getBoundingClientRect(); return `${b.left - a.left}px ${b.top - a.top}px`; };
    const glide = cssMs("--dur-glide"), easing = getComputedStyle(root).getPropertyValue("--ease").trim();
    const go = el.animate([{ translate: "0 0" }, { translate: way() }], { delay: glide * 0.3, duration: glide * 0.7, easing, fill: "both" });
    // A new window size moves the page's own clock: this one goes straight to where it is now.
    const place = () => { go.cancel(); el.style.translate = "none"; el.style.translate = way(); };
    addEventListener("resize", place);
    return () => { removeEventListener("resize", place); go.cancel(); };
  }, [away]);

  const pct = Math.round(progress * 100);
  return (
    <div ref={block} className={`loader-now${waiting ? "" : " is-now"}`}>
      <p className="label-mono" aria-hidden="true"><ClockDate t={now} /></p>
      <time className="clock-time" aria-hidden="true"><Digits t={now} /></time> {/* not a <p>: see Clock.tsx */}
      {waiting
        ? <p className="loader-state label-mono" role="progressbar" aria-label="Loading planet maps" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            Loading<span className="loader-what"> planet maps</span> <span className="loader-pct">{pct} %</span>
          </p>
        : <p className="loader-state label-mono" aria-hidden="true">Now<ClockUtc t={now} /></p>}
    </div>
  );
}
