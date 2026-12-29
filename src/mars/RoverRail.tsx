import { Fragment, useRef } from "react";
import { readout } from "../lib/astro";
import { count, dayPlain, lightTimeParts, type Units } from "../lib/format";
import { solDate } from "../lib/mars";
import { linkName } from "../lib/astro";
import { followLink } from "../state/router";
import { useStore } from "../state/store";
import { useRailCovered } from "../ui/Sheet";
import { UnitsSwitch } from "../ui/UnitsSwitch";
import { useFoldCue } from "../ui/useFoldCue";
import { useSecondTick } from "../ui/useNow";
import type { Stop } from "./ground";

const FT = 0.3048, MI = 1609.344;
/** Metres driven, and metres climbed: ["28.14", "mi", "miles"], ["2,072", "ft", "feet"]. */
const drivenParts = (m: number, u: Units) => (u === "imperial" ? [(m / MI).toFixed(2), "mi", "miles"] : [(m / 1000).toFixed(2), "km", "kilometres"]);
const climbParts = (m: number, u: Units) => [Math.round(u === "imperial" ? m / FT : m).toLocaleString("en-US"), u === "imperial" ? "ft" : "m", u === "imperial" ? "feet higher than the landing site" : "metres higher than the landing site"];

/** The rover's rail: how far it has driven and climbed, how far off it is in light time, and when NASA last said where it was. */
export function RoverRail({ stops }: { stops: Stop[] | null }) {
  const selected = useStore((s) => s.selected), units = useStore((s) => s.units), covered = useRailCovered();
  const ref = useRef<HTMLElement>(null);
  useSecondTick();
  useFoldCue(ref, stops);
  const last = stops?.[stops.length - 1], light = lightTimeParts(readout("Mars", new Date()).lightSec);
  const [, day, year] = last ? /^(.*) (\d+)$/.exec(dayPlain(solDate(last.sol + 0.5)))! : [];
  const row = (label: string, parts: string[] | undefined) => (
    <div>
      <dt className="label-mono">{label}</dt>
      <dd>{parts ? <><span className="readout-val">{parts[0]}</span> <span className="readout-unit" aria-hidden="true">{parts[1]}</span><span className="visually-hidden">{parts[2]}</span></> : <span className="readout-val" aria-hidden="true">–</span>}</dd>
    </div>
  );
  return (
    <aside ref={ref} className="rail" aria-labelledby="rover-name" inert={covered} data-obstacle data-backing>
      <a href={`/?body=${linkName(selected)}`} className="label-mono rail-kicker rail-home" onClick={followLink}><span aria-hidden="true">←</span> <span className="rail-home-name">Solar system</span></a>
      <UnitsSwitch />
      <h2 className="body-name is-craft" id="rover-name">Perseverance</h2>
      <dl className="readouts">
        {row("Driven", last && drivenParts(last.drivenM, units))}
        {row("Climbed", last && climbParts(last.heightM - stops![0].heightM, units))}
        <div>
          <dt className="label-mono">Light time</dt>
          <dd>
            {light.map(([v, u], i) => <Fragment key={u}>{i > 0 && " "}<span className="readout-val" aria-hidden="true">{v}</span> <span className="readout-unit" aria-hidden="true">{u}</span></Fragment>)}
            <span className="visually-hidden">{light.map(([v, u]) => count(Number(v), u === "h" ? "hour" : u === "min" ? "minute" : "second")).join(" ")}</span>
          </dd>
        </div>
      </dl>
      <p className="label-mono rover-reported">{last ? <>Last reported sol {last.sol} · {day}<span className="visually-hidden"> {year}</span></> : "\u00a0"}</p>
    </aside>
  );
}
