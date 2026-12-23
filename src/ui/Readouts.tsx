import { Fragment } from "react";
import { readout } from "../lib/astro";
import type { TargetId } from "../lib/astro";
import { distParts, lightTimeParts, rateParts } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

// Spoken and copied forms of the units; the mono abbreviations are for the eye only. Singular for 1.
const UNIT_WORDS: Record<string, string> = { h: "hour", min: "minute", s: "second" };
const unitWords = (v: string, u: string) => `${UNIT_WORDS[u]}${Number(v) === 1 ? "" : "s"}`;

/**
 * The selected body's distance, light time and range rate for the time on the clock: a ruled row on
 * phones, a ledger from 768 px up (docs/plans/instrument-row.md). Recomputed every second and whenever the ruler moves.
 * Earth is measured from the Sun; everything else from Earth.
 */
export function Readouts({ id }: { id: TargetId }) {
  useSecondTick();
  useStore((s) => s.offsetMs); // re-render while scrubbing
  const units = useStore((s) => s.units);
  const r = readout(id, displayTime());
  if (!r) return null; // a spacecraft in the second its path ends: the rail's next render says so (CraftGap)
  const [dist, distUnit, distWords] = distParts(r.km, units);
  const rate = rateParts(r.rateKms, units);
  return (
    <dl className="readouts">
      <div>
        <dt className="label-mono">{r.fromSun ? "From Sun" : "From Earth"}</dt>
        <dd>
          <span className="readout-val">{dist}</span>{" "}
          <span className="readout-unit" aria-hidden="true">{distUnit}</span>
          <span className="visually-hidden">{distWords}</span>
        </dd>
      </div>
      <div>
        <dt className="label-mono">Light time</dt>
        <dd>
          {lightTimeParts(r.lightSec).map(([v, u], i) => (
            <Fragment key={u}>{i > 0 && " "}<span className="readout-val">{v}</span> <span className="readout-unit" aria-hidden="true">{u}</span><span className="visually-hidden">{unitWords(v, u)}</span></Fragment>
          ))}
        </dd>
      </div>
      <div>
        <dt className="label-mono">{rate.word}</dt>
        <dd><span className="readout-val">{rate.value}</span> <span className="readout-unit" aria-hidden="true">{rate.unit}</span>
          <span className="visually-hidden">{rate.unitWords}</span></dd>
      </div>
    </dl>
  );
}
