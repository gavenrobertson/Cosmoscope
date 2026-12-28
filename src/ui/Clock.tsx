import { offsetText, offsetWords } from "../lib/format";
import { displayTime, useStore, wallOffset } from "../state/store";
import { ClockDate, ClockUtc, Digits } from "./Digits";
import { Counter } from "./LightLayer";
import { useSecondTick } from "./useNow";

/** The oversized clock, in the visitor's own time (docs/plans/local-time.md). Amber at now; ink when scrubbed away from now. */
export function Clock() {
  useSecondTick();
  const offset = useStore((s) => s.offsetMs);
  const crossing = useStore((s) => s.crossing), watching = crossing !== null && crossing.phase !== "framing";
  const t = displayTime();
  const isNow = offset === 0, away = wallOffset();
  return (
    <section className={`clock reveal${isNow ? " is-now" : ""}`} style={{ ["--i" as string]: 1 }} aria-label="Time shown" data-obstacle data-backing>
      <p className="clock-date label-mono"><ClockDate t={t} speed={crossing?.phase === "crossing" ? crossing.speed : 0} /></p>
      {/* A time, not a paragraph: text-spacing overrides (WCAG 1.4.12) add paragraph space after a <p>,
          which at this size pushed the clock up over the masthead. */}
      <time className="clock-time" dateTime={t.toISOString()}><Digits t={t} /></time>
      {/* The abbreviated offset is for the eye; screen readers hear it in words (docs/copy.md). */}
      <p className="clock-state label-mono">
        {watching ? <Counter /> : <>{isNow ? "Now" : <><span aria-hidden="true">{offsetText(away)}<span className="clock-wide"> from now</span></span><span className="visually-hidden">{offsetWords(away)}</span></>}<ClockUtc t={t} /></>}
      </p>
    </section>
  );
}
