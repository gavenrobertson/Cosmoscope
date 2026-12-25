import { lightTimeParts, lightTimeFull, hms, dayPlain } from "../lib/format";
import { crossing, tickUnit } from "../lib/light";
import { isCraft, readout } from "../lib/astro";
import { useMotion } from "../scene/motion";
import { crossingNow, sourceName, watchCrossing } from "../state/crossing";
import { displayTime, setLightDelay, useStore } from "../state/store";
import { useSecondTick } from "./useNow";

/** The Layers sheet's Light delay switch, and while it's on, the way to watch one pulse cross. */
export function LightLayer() {
  const on = useStore((s) => s.layers.lightDelay), id = useStore((s) => s.selected);
  useStore((s) => s.offsetMs);
  const r = on ? readout(id, displayTime()) : null;
  return (
    <section className="craft-layer">
      <div className="switch">
        <button type="button" className="switch-btn label-mono" aria-pressed={on} onClick={() => setLightDelay(!on)}>
          <span>Light delay {on ? "on" : "off"}</span>
        </button>
        <p className="sheet-text">{r
          ? `The line is ${id === "Earth" ? "sunlight" : `${isCraft(id) ? "the signal" : "light"} from ${sourceName(id)}`} on its way to Earth, at its real speed. Each tick left ${tickUnit(r.lightSec).words} after the one ahead. It bends and seems to speed up near the Sun because distances are on a square-root scale.`
          : "Shows the light on its way to Earth, at its real speed."}</p>
        {r && <WatchIt />}
      </div>
    </section>
  );
}

/** Runs the clock until one pulse has crossed. Under reduced motion, a sentence with the time it would arrive. */
export function WatchIt() {
  const still = useMotion() !== "on", id = useStore((s) => s.selected);
  useStore((s) => s.offsetMs);
  if (still) return <ArrivesAt />;
  return crossingNow(id) && <button type="button" className="rail-action" onClick={watchCrossing}>Watch it cross</button>;
}
function ArrivesAt() {
  useSecondTick();
  const id = useStore((s) => s.selected), now = useStore((s) => s.offsetMs === 0);
  const t = displayTime(), c = crossing(id, t);
  if (!c) return null;
  const there = new Date(t.getTime() + c.sec * 1000), sameDay = there.getUTCDate() === t.getUTCDate();
  return <p className="sheet-text">{isCraft(id) ? "A signal" : id === "Earth" ? "Sunlight" : "The light"} leaving {now ? "now" : "then"} arrives at {hms(there)} UTC{sameDay ? "" : ` on ${dayPlain(there)}`}.</p>;
}

/** The clock's bottom line during a crossing: how long the pulse has been on its way, then how long it took. */
export function Counter() {
  const c = useStore((s) => s.crossing);
  if (!c || c.phase === "framing") return null;
  const parts = (sec: number) => lightTimeParts(sec).slice(sec < 60 ? 1 : 0).map((p) => p.join("\u00a0")).join(" ");
  if (c.phase === "arrived") return <><span className="clock-wide">Reached Earth after</span><span className="clock-narrow">Crossed in</span> {parts(c.sec)}</>;
  return <>Left <span className="clock-wide">{sourceName(c.id)} </span>{parts((displayTime().getTime() - c.left) / 1000)} ago</>;
}

/** The crossing in words, once as it leaves and once as it lands: the counter itself isn't read out. */
export function CrossingStatus() {
  const c = useStore((s) => s.crossing);
  return (
    <p className="visually-hidden" role="status">
      {c?.phase === "crossing" && `A pulse has left ${sourceName(c.id)}. ${c.speed > 1 ? `The clock is running ${c.speed.toLocaleString("en-US")} times faster. ` : ""}Escape stops it.`}
      {c?.phase === "arrived" && `It reached Earth after ${lightTimeFull(c.sec)}.`}
    </p>
  );
}
