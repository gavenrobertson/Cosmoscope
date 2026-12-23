import { FULL, SMALL } from "../lib/mark";
import "./mark.css";

/** The logo mark at interface sizes. Always beside the word Cosmoscope, so it has no name of its own. */
export function Mark() {
  const { orbit, planet } = SMALL;
  return (
    <svg className="logo-mark" viewBox="0 0 96 96" aria-hidden="true">
      <path className="mark-orbit" d={orbit.d} strokeWidth={orbit.width} />
      <circle className="mark-planet" {...planet} />
    </svg>
  );
}

/** The full mark, in two layers so the planet can travel its orbit and leave the ticks behind it (loader.css). */
export function FullMark() {
  const { short, long, planet } = FULL;
  return (
    <>
      <svg className="logo-mark mark-ticks" viewBox="0 0 96 96" aria-hidden="true">
        <path className="mark-orbit" d={short.d} strokeWidth={short.width} />
        <path className="mark-orbit" d={long.d} strokeWidth={long.width} />
      </svg>
      <svg className="logo-mark mark-traveller" viewBox="0 0 96 96" aria-hidden="true"><circle className="mark-planet" {...planet} /></svg>
    </>
  );
}
