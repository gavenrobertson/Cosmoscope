import { SMALL } from "../lib/mark";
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
