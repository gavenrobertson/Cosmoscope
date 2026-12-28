import { dateLine, offsetText, offsetWords } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { Digits } from "./Digits";
import { Counter } from "./LightLayer";
import { useSecondTick } from "./useNow";

/** The oversized UTC clock. Amber at now; ink when scrubbed away from now. */
export function Clock() {
  useSecondTick();
  const offset = useStore((s) => s.offsetMs);
  const crossing = useStore((s) => s.crossing), watching = crossing !== null && crossing.phase !== "framing";
  const t = displayTime();
  const isNow = offset === 0;
  return (
    <section className={`clock reveal${isNow ? " is-now" : ""}`} style={{ ["--i" as string]: 1 }} aria-label="Time shown" data-obstacle data-backing>
      <p className="clock-date label-mono">{crossing?.phase === "crossing" ? <><span className="clock-wide">{dateLine(t).slice(0, 4)}</span>{dateLine(t).slice(4)}</> : dateLine(t)}{crossing?.phase === "crossing" && crossing.speed > 1 && ` · ×${crossing.speed.toLocaleString("en-US")}`}</p>
      {/* A time, not a paragraph: text-spacing overrides (WCAG 1.4.12) add paragraph space after a <p>,
          which at this size pushed the clock up over the masthead. */}
      <time className="clock-time" dateTime={t.toISOString()}><Digits t={t} /></time>
      {/* The abbreviated offset is for the eye; screen readers hear it in words (docs/copy.md). */}
      <p className="clock-state label-mono">
        {watching ? <Counter /> : isNow ? "Now" : <><span aria-hidden="true">{offsetText(offset)} from now</span><span className="visually-hidden">{offsetWords(offset)}</span></>}
      </p>
    </section>
  );
}
