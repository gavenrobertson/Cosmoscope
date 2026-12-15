import { dateLine, hms, offsetText } from "../lib/format";
import { displayTime, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

/** The oversized UTC clock. Amber at now; ink when scrubbed away from now. */
export function Clock() {
  useSecondTick();
  const offset = useStore((s) => s.offsetMs);
  const t = displayTime();
  const isNow = offset === 0;
  return (
    <section className={`clock reveal${isNow ? " is-now" : ""}`} style={{ ["--i" as string]: 1 }} aria-label="Time shown" data-obstacle data-backing>
      <p className="clock-date label-mono">{dateLine(t)}</p>
      <h1 className="clock-time">{hms(t)}</h1>
      <p className="clock-state label-mono">{isNow ? "Now" : `${offsetText(offset)} from now`}</p>
    </section>
  );
}
