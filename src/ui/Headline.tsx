import { readout, type BodyId } from "../lib/astro";
import { dayLine, distParts, lightTimeWords } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

/**
 * The readouts as two sentences, for the time on the clock (docs/copy.md, Headline sentence). Away from
 * now it opens with the day shown and says how long the light takes, so it never claims "left" of another day.
 */
export function Headline({ id }: { id: BodyId }) {
  useSecondTick();
  const offset = useStore((s) => s.offsetMs), now = offset === 0, past = offset < 0;
  const units = useStore((s) => s.units);
  const t = displayTime();
  const r = readout(id, t);
  const [dist, , words] = distParts(r.km, units);
  const name = id === "Sun" ? "the Sun" : id;
  const lead = `${name} ${past ? "was" : "is"} ${dist} ${words} ${r.fromSun ? "from the Sun" : "away"}.`;
  const light = lightTimeWords(r.lightSec);
  return (
    <p className="headline">
      <span className="headline-lead">{now ? lead[0].toUpperCase() + lead.slice(1) : `On ${dayLine(t)}, ${lead}`}</span>{" "}
      {r.fromSun
        ? now ? `The sunlight reaching it left ${light} ago.` : `Sunlight ${past ? "took" : "takes"} ${light} to reach it.`
        : now ? `Its light left ${light} ago.` : `Its light ${past ? "took" : "takes"} ${light} to reach Earth.`}
    </p>
  );
}
