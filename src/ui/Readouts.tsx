import { Fragment } from "react";
import { readout } from "../lib/astro";
import type { BodyId } from "../lib/astro";
import { kmParts, lightTimeParts, rateParts } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

/**
 * The selected body's distance, light time and range rate for the time on the clock, as one
 * ruled row (docs/plans/instrument-row.md). Recomputed every second and whenever the ruler moves.
 * Earth is measured from the Sun; everything else from Earth.
 */
export function Readouts({ id }: { id: BodyId }) {
  useSecondTick();
  useStore((s) => s.offsetMs); // re-render while scrubbing
  const r = readout(id, displayTime());
  const [dist, distUnit] = kmParts(r.km);
  const rate = rateParts(r.rateKms);
  return (
    <dl className="readouts">
      <div>
        <dt className="label-mono">{r.fromSun ? "From Sun" : "From Earth"}</dt>
        <dd><span className="readout-val">{dist}</span> <span className="readout-unit">{distUnit}</span></dd>
      </div>
      <div>
        <dt className="label-mono">Light time</dt>
        <dd>
          {lightTimeParts(r.lightSec).map(([v, u], i) => (
            <Fragment key={u}>{i > 0 && " "}<span className="readout-val">{v}</span> <span className="readout-unit">{u}</span></Fragment>
          ))}
        </dd>
      </div>
      <div>
        <dt className="label-mono">{rate.word}</dt>
        <dd><span className="readout-val">{rate.value}</span> <span className="readout-unit">km/s</span></dd>
      </div>
    </dl>
  );
}
