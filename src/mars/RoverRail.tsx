import { Fragment, useRef, type FocusEvent } from "react";
import { readout } from "../lib/astro";
import { count, dayPlain, lightTimeParts, type Units } from "../lib/format";
import { solDate } from "../lib/mars";
import { linkName } from "../lib/astro";
import { followLink } from "../state/router";
import { displayTime, setState, useStore } from "../state/store";
import { useRailCovered } from "../ui/Sheet";
import { UnitsSwitch } from "../ui/UnitsSwitch";
import { useFoldCue } from "../ui/useFoldCue";
import { useSecondTick } from "../ui/useNow";
import { stopOn, type Stop } from "./ground";
import { RoverPhotos } from "./RoverPhotos";
import { ROVERS, theRover, useRover } from "./rovers";
import { useSol } from "./useSol";

const FT = 0.3048, MI = 1609.344;
/** Metres driven, and metres climbed or descended: ["28.14", "mi", "miles"], ["2,072", "ft", "feet higher...", "Climbed"]. */
const drivenParts = (m: number, u: Units) => (u === "imperial" ? [(m / MI).toFixed(2), "mi", "miles"] : [(m / 1000).toFixed(2), "km", "kilometres"]);
const climbParts = (m: number, u: Units) => {
  const n = Math.round(u === "imperial" ? m / FT : m);
  return [Math.abs(n).toLocaleString("en-US"), u === "imperial" ? "ft" : "m", `${u === "imperial" ? "feet" : "metres"} ${n < 0 ? "lower" : "higher"} than the landing site`, n < 0 ? "Descended" : "Climbed"];
};

/** Under the readouts: that the position is the last one reported, or what the rover did that sol. */
function Placed({ stops, sol, units }: { stops: Stop[]; sol: number; units: Units }) {
  const here = stopOn(stops, sol), i = stops.indexOf(here);
  if (i === stops.length - 1 && sol > here.sol) {
    const [, day, year] = /^(.*) (\d+)$/.exec(dayPlain(solDate(here.sol + 0.5, theRover().clock)))!;
    return <>Last reported sol {here.sol} · {day}<span className="visually-hidden"> {year}</span></>;
  }
  if (!i) return <>At its landing site</>;
  if (sol > here.sol) return <>Parked since sol {here.sol}</>;
  const m = here.droveM;
  return <>Drove {Math.round(units === "imperial" ? m / FT : m).toLocaleString("en-US")} {units === "imperial" ? "ft" : "m"} this sol</>;
}

/** Scrolled in a short window, it comes back to its top when the focus leaves it (as BodyRail). */
function onBlur(e: FocusEvent<HTMLElement>) { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) e.currentTarget.scrollTop = 0; }

/** The rover's rail on the sol shown: how far it had driven and climbed, how far off it was in light time, how its place is known, and three of its photos. */
export function RoverRail({ stops }: { stops: Stop[] | null }) {
  const selected = useStore((s) => s.selected), units = useStore((s) => s.units), covered = useRailCovered();
  const ref = useRef<HTMLElement>(null);
  const rover = useRover(), other = ROVERS[rover.id === "curiosity" ? "perseverance" : "curiosity"];
  useSecondTick();
  useFoldCue(ref, stops);
  const sol = useSol(), here = stops && stopOn(stops, sol), light = lightTimeParts(readout("Mars", displayTime()).lightSec);
  const climbed = here && climbParts(here.heightM - stops[0].heightM, units);
  const row = (label: string, parts: string[] | null) => (
    <div>
      <dt className="label-mono">{label}</dt>
      <dd>{parts ? <><span className="readout-val">{parts[0]}</span> <span className="readout-unit" aria-hidden="true">{parts[1]}</span><span className="visually-hidden">{parts[2]}</span></> : <span className="readout-val" aria-hidden="true">–</span>}</dd>
    </div>
  );
  return (
    <aside ref={ref} className="rail" aria-labelledby="rover-name" inert={covered} onBlur={onBlur} data-obstacle data-backing>
      <a href={`/?body=${linkName(selected)}`} className="label-mono rail-kicker rail-home" onClick={followLink}><span aria-hidden="true">←</span> <span className="rail-home-name">Solar system</span></a>
      <UnitsSwitch />
      <h2 className="body-name is-craft" id="rover-name">{rover.name}</h2>
      <dl className="readouts">
        {row("Driven", here && drivenParts(here.drivenM, units))}
        {row(climbed?.[3] ?? "Climbed", climbed)}
        <div>
          <dt className="label-mono">Light time</dt>
          <dd>
            {light.map(([v, u], i) => <Fragment key={u}>{i > 0 && " "}<span className="readout-val" aria-hidden="true">{v}</span> <span className="readout-unit" aria-hidden="true">{u}</span></Fragment>)}
            <span className="visually-hidden">{light.map(([v, u]) => count(Number(v), u === "h" ? "hour" : u === "min" ? "minute" : "second")).join(" ")}</span>
          </dd>
        </div>
      </dl>
      <p className="label-mono rover-reported">{stops ? <Placed stops={stops} sol={sol} units={units} /> : "\u00a0"}</p>
      <RoverPhotos />
      <div className="rail-actions">
        <button type="button" className="rail-action details-btn" onClick={() => setState({ sheet: "details", photo: null })}>Details</button>
        <a href={other.path} className="rail-action go-rover" onClick={followLink}>{other.name} <span aria-hidden="true">→</span></a>
      </div>
    </aside>
  );
}
