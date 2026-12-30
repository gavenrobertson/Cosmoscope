import { Fragment } from "react";
import { dayShort, hms, timeParts, timeText, weekday, zoneName, type Hms } from "../lib/format";

// The oversized clock's lines, in the visitor's own time (docs/plans/local-time.md). In their own file, so the
// loading screen, which shows them too, doesn't wait for the page's code.

/** "Mon 28 Dec 2026 · CST". During a crossing the speed takes the zone's place on phones, and the weekday goes. */
export function ClockDate({ t, speed = 0 }: { t: Date; speed?: number }) {
  const zone = <Fragment> · {zoneName(t)}</Fragment>;
  return (
    <>
      <span className={speed ? "clock-wide" : "clock-weekday"}>{weekday(t)} </span>{dayShort(t).slice(4)} {t.getFullYear()}
      {speed ? <span className="clock-wide">{zone}</span> : zone}
      {speed > 1 && ` · ×${speed.toLocaleString("en-US")}`}
    </>
  );
}

/** Hours and minutes large, seconds small beside them, AM or PM over the seconds (base.css .clock-time). Heard as one time, not in pieces; the last colon isn't drawn, only copied. */
export function Digits({ t }: { t: Date | Hms }) {
  const [h, m, s, half] = timeParts(t);
  return (
    <>
      <span aria-hidden="true">
        {h}<span className="clock-colon">:</span>{m}
        <span className="clock-sec"><span className="clock-gap">:</span>{s}{half && <><span className="clock-gap">{"\u00a0"}</span><span className="clock-half">{half}</span></>}</span>
      </span>
      <span className="visually-hidden">{timeText(t)}</span>
    </>
  );
}

/** " · 15:15 UTC", after the state line, unless the visitor's own time is UTC. */
export function ClockUtc({ t }: { t: Date }) {
  return t.getTimezoneOffset() === 0 ? null : <span className="clock-utc"> · {hms(t).slice(0, 5)} UTC</span>;
}
