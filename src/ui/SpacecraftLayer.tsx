import { useRef } from "react";
import { CRAFT_IDS, readout, type CraftId } from "../lib/astro";
import { craftState, fetched, pathOf } from "../lib/spacecraft";
import { dayPlain, distParts } from "../lib/format";
import { displayTime, loadCrafts, selectBody, setSpacecraft, setState, useStore } from "../state/store";
import { useMedia, WIDE } from "./Sheet";
import { useSecondTick } from "./useNow";

/** Why a spacecraft isn't in the scene, or null while it is: its path hasn't loaded, or the clock is outside it. */
export function useCraftGap(id: CraftId): string | null {
  const crafts = useStore((s) => s.crafts);
  useStore((s) => s.offsetMs);
  if (crafts === "failed") return "Spacecraft didn\u2019t load.";
  const p = pathOf(id), state = craftState(id, displayTime());
  if (!p || crafts !== "ready") return "Loading its path.";
  if (state === "before") return `Not launched until ${dayPlain(p.start)}.`; // true whichever side of today it is
  return state === "after" ? `Its path is known until ${dayPlain(p.end)}.` : null;
}

/** The rail's line in place of the readouts while a spacecraft isn't in the scene. */
export function CraftGap({ text }: { text: string }) {
  const failed = useStore((s) => s.crafts === "failed");
  return (
    <div className="craft-gap" role="status">
      <p className="sheet-text">{text}</p>
      {/* The button goes with the message, so focus moves to Details, or in the sheet to Close, rather than being lost. */}
      {failed && <button type="button" className="rail-action" onClick={(e) => {
        e.currentTarget.closest(".rail, .sheet")?.querySelector<HTMLElement>(".details-btn, .sheet-close")?.focus({ preventScroll: true });
        loadCrafts();
      }}>Try again</button>}
    </div>
  );
}

/** Where a spacecraft's figures come from, in Details. */
export function CraftSource({ id }: { id: CraftId }) {
  useStore((s) => s.offsetMs);
  const state = craftState(id, displayTime());
  const p = pathOf(id);
  if (!p || !fetched) return null;
  return (
    <section className="sheet-section" aria-labelledby="path-title">
      <h3 className="label-mono" id="path-title">Path</h3>
      <p className="sheet-text">{state !== "before" && `Launched ${dayPlain(p.start)}. `}Path from JPL Horizons, fetched {dayPlain(fetched)}.{state !== "after" && " Days ahead follow its planned path, which can change."}</p>
    </section>
  );
}

/** The Layers sheet's Spacecraft switch, and while it's on, the list: each one's distance, and a flight to it. */
export function SpacecraftLayer() {
  const on = useStore((s) => s.layers.spacecraft);
  const failed = useStore((s) => s.crafts === "failed");
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <section className="craft-layer">
      <div className="switch">
        {/* The same pattern as Motion and Sound: the state is in the words, which are its name. */}
        <button ref={toggle} type="button" className="switch-btn label-mono" aria-pressed={on} onClick={() => setSpacecraft(!on)}>
          <span>Spacecraft {on ? "on" : "off"}</span>
        </button>
        {!(on && failed) && <p className="sheet-text">{on ? "Distances are from Earth. Pick one to fly there." : "Adds eight, from Voyager 1 to Europa Clipper, each on its real path."}</p>}
      </div>
      {on && (failed ? (
        <div className="photos-failed" role="status">
          <p className="sheet-text">Spacecraft didn&rsquo;t load.</p>
          {/* As above: focus goes to the switch. */}
          <button type="button" className="rail-action" onClick={() => { toggle.current?.focus(); loadCrafts(); }}>Try again</button>
        </div>
      ) : (
        <>
          <ul className="craft-list" aria-label="Fly to">
            {CRAFT_IDS.map((id) => <CraftRow key={id} id={id} />)}
          </ul>
          <p className="sheet-text">Webb, Juno and the Mars orbiters are inside their planet&rsquo;s disc at this scale, so they aren&rsquo;t shown. One that&rsquo;s behind a planet is hidden until the view turns.</p>
        </>
      ))}
    </section>
  );
}

function CraftRow({ id }: { id: CraftId }) {
  useSecondTick();
  useStore((s) => s.offsetMs);
  const units = useStore((s) => s.units);
  const selected = useStore((s) => s.selected === id);
  const wide = useMedia(WIDE);
  const gap = useCraftGap(id), ready = useStore((s) => s.crafts === "ready");
  const r = gap === null ? readout(id, displayTime()) : null;
  const [dist, unit, words] = r ? distParts(r.km, units) : [];
  return (
    <li>
      <button
        type="button"
        className={gap && ready ? "is-gap" : undefined}
        aria-current={selected ? "true" : undefined}
        // On phones the sheet covers the scene, so it closes to show the flight.
        onClick={() => { selectBody(id); if (!wide) setState({ sheet: null }); }}
      >
        <span className="craft-name">{id}</span>{" "}
        {r ? <span className="craft-dist">{dist} <span aria-hidden="true">{unit}</span><span className="visually-hidden">{words} from Earth</span></span>
          : <span className="craft-dist">{ready ? gap?.replace(/\.$/, "").replace("Its path is", "Path") : "Loading"}</span>}
      </button>
    </li>
  );
}
