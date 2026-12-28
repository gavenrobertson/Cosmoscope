import { hms } from "../lib/format";

/**
 * The oversized clock's time: hours and minutes large, seconds small beside them (base.css .clock-time). In its own
 * file, so the loading screen, which shows it too, doesn't wait for the page's code. Heard as one time, not in
 * pieces; the last colon isn't drawn, only copied.
 */
export function Digits({ t }: { t: Date }) {
  const time = hms(t), [h, m, s] = time.split(":");
  return (
    <>
      <span aria-hidden="true">{h}<span className="clock-colon">:</span>{m}<span className="clock-sec"><span className="clock-gap">:</span>{s}</span></span>
      <span className="visually-hidden">{time}</span>
    </>
  );
}
