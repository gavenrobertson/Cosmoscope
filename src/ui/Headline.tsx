import { isCraft, readout, type TargetId } from "../lib/astro";
import { dayLine, distParts, lightTimeWords } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

/**
 * The readouts as two sentences, for the time on the clock (docs/copy.md, Headline sentence). Away from
 * now it opens with the day shown and says how long the light takes, so it never claims "left" of another day.
 */
export function Headline({ id }: { id: TargetId }) {
  useSecondTick();
  const offset = useStore((s) => s.offsetMs), now = offset === 0, past = offset < 0;
  const units = useStore((s) => s.units);
  const t = displayTime();
  const r = readout(id, t);
  if (!r) return null;
  const [dist, , words] = distParts(r.km, units);
  const name = id === "Sun" ? "the Sun" : id;
  const lead = `${name} ${past ? "was" : "is"} ${dist} ${words} ${r.fromSun ? "from the Sun" : "away"}.`;
  const light = lightTimeWords(r.lightSec);
  // A spacecraft has a signal, not light of its own; nobody can promise one from a day still to come.
  const signal = now ? `Its signal takes ${light} to reach Earth.` : past ? `Its signal took ${light} to reach Earth.` : `A signal from it would take ${light} to reach Earth.`;
  return (
    <p className="headline">
      <span className="headline-lead">{now ? lead[0].toUpperCase() + lead.slice(1) : `On ${dayLine(t)}, ${lead}`}</span>{" "}
      {isCraft(id) ? signal : r.fromSun
        ? now ? `The sunlight reaching it left ${light} ago.` : `Sunlight ${past ? "took" : "takes"} ${light} to reach it.`
        : now ? `Its light left ${light} ago.` : `Its light ${past ? "took" : "takes"} ${light} to reach Earth.`}
    </p>
  );
}
