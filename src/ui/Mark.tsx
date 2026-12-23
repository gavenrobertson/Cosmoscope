import { FULL, SMALL } from "../lib/mark";
import "./mark.css";

/** The logo mark at interface sizes. Always beside the word Cosmoscope, so it has no name of its own. */
export function Mark() {
  const { frame, planet } = SMALL;
  return (
    <svg className="logo-mark" viewBox="0 0 96 96" aria-hidden="true">
      <path className="mark-line" d={frame.d} strokeWidth={frame.width} />
      <circle className="mark-lit" {...planet} />
    </svg>
  );
}

/** The full mark, in two layers so the brackets can close on the planet while it turns into the light (loader.css). */
export function FullMark() {
  const { frame, lit, edge } = FULL;
  return (
    <>
      <svg className="logo-mark mark-frame" viewBox="0 0 96 96" aria-hidden="true">
        <path className="mark-line" d={frame.d} strokeWidth={frame.width} />
      </svg>
      <svg className="logo-mark mark-globe" viewBox="0 0 96 96" aria-hidden="true">
        <circle className="mark-line" cx="48" cy="48" r={edge.r} strokeWidth={edge.width} />
        <path className="mark-lit" {...lit} />
      </svg>
    </>
  );
}
