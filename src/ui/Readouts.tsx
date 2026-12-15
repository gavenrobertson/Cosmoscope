import { Fragment } from "react";
import { readout } from "../lib/astro";
import type { BodyId } from "../lib/astro";
import { kmParts, lightTimeParts, rateParts } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

// Spoken and copied forms of the units; the mono abbreviations are for the eye only.
const UNIT_WORDS: Record<string, string> = { h: "hours", min: "minutes", s: "seconds" };

/**
 * The selected body's distance, light time and range rate for the time on the clock: a ruled row on
 * phones, a ledger from 768 px up (docs/plans/instrument-row.md). Recomputed every second and whenever the ruler moves.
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
        <dd>
          <span className="readout-val">{dist}</span>{" "}
          <span className="readout-unit" aria-hidden="true">{distUnit}</span>
          <span className="visually-hidden">{distUnit === "B km" ? "billion" : "million"} kilometres</span>
        </dd>
      </div>
      <div>
        <dt className="label-mono">Light time</dt>
        <dd>
          {lightTimeParts(r.lightSec).map(([v, u], i) => (
            <Fragment key={u}>{i > 0 && " "}<span className="readout-val">{v}</span> <span className="readout-unit" aria-hidden="true">{u}</span><span className="visually-hidden">{UNIT_WORDS[u]}</span></Fragment>
          ))}
        </dd>
      </div>
      <div>
        <dt className="label-mono">{rate.word}</dt>
        <dd><span className="readout-val">{rate.value}</span> <span className="readout-unit" aria-hidden="true">km/s</span>
          <span className="visually-hidden">kilometres per second</span></dd>
      </div>
    </dl>
  );
}
