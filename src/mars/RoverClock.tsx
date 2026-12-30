import { count, dayShort, hms, timeText, zoneName, type Hms } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { Digits } from "../ui/Digits";
import { SOL_MS, solShown } from "./time";
import { useMarsSecond } from "./useSol";

/** "879 sols ago", or in hours or minutes for less than one; the last part of a sol isn't counted. */
export function agoText(ms: number) {
  const sols = Math.floor(-ms / SOL_MS + 1e-6), hours = Math.floor(-ms / 3600000);
  return `${sols ? count(sols, "sol") : hours ? count(hours, "hour") : count(Math.floor(-ms / 60000), "minute")} ago`;
}

/** The oversized clock, in the time of day at the rover: amber at now, ink on any other sol. Below, when that is here. */
export function RoverClock() {
  useMarsSecond();
  const offset = useStore((s) => s.offsetMs), isNow = offset === 0;
  const t = displayTime(), sol = solShown(), s = Math.floor((sol % 1) * 86400);
  const there: Hms = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60], utc = t.getTimezoneOffset() === 0;
  return (
    <section className={`clock${isNow ? " is-now" : ""}`} aria-label="Time shown, at the rover" data-obstacle data-backing>
      <p className="clock-date label-mono">Sol {Math.floor(sol)} · Mars time</p>
      <time className="clock-time" dateTime={t.toISOString()}><Digits t={there} /></time>
      <p className="clock-state label-mono">
        {isNow
          ? <>Now · {timeText(t, false)} {zoneName(t)}{!utc && <span className="clock-utc clock-wide"> · {hms(t).slice(0, 5)} UTC</span>}</>
          : <><span className="clock-ago">{agoText(offset)} · </span>{dayShort(t).slice(4)} {t.getFullYear()}</>}
      </p>
    </section>
  );
}
