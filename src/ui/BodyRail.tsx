import { useEffect, useRef } from "react";
import { BODIES, isCraft, type CraftId } from "../lib/astro";
import { goHome, selectBody, setState, useStore } from "../state/store";
import { followLink } from "../state/router";
import { PhotoRow } from "./Photos";
import { Readouts } from "./Readouts";
import { CraftGap, useCraftGap } from "./SpacecraftLayer";
import { useMedia, useRailCovered, WIDE } from "./Sheet";
import { UnitsSwitch } from "./UnitsSwitch";
import { useFoldCue } from "./useFoldCue";

/**
 * Selected body: right rail on tablet and desktop, top block on phones (docs/plans/rail-redesign.md).
 * MI · KM ends the "Selected" line, which is the way back to the whole system while the camera is at a body
 * (docs/plans/planet-picker.md). Details sits in the actions row from 768 px up (first, then Go to surface),
 * and on the name's line on phones. Each is rendered once and placed by CSS grid (live.css), so crossing a breakpoint
 * (rotating a phone) never remounts it and focus stays. Go to surface is the exception: on phones it comes after the
 * list, so picking Mars doesn't push the list down, and it moves in the page too, so Tab follows what's seen.
 */
export function BodyRail() {
  const selected = useStore((s) => s.selected);
  const covered = useRailCovered(), wide = useMedia(WIDE);
  const home = useStore((s) => s.flight.home);
  const goSurface = selected === "Mars" && <a href="/mars" className="rail-action go-surface" onClick={followLink}>Go to surface <span aria-hidden="true">→</span></a>;
  const ref = useRef<HTMLElement>(null);

  useFoldCue(ref, selected, home);

  // A scrolled rail comes back to its top, so the selected body's name and readouts show: when a body is
  // picked or left, unless the keyboard is in the rail (that would scroll the focused button out of view)...
  useEffect(() => {
    const rail = ref.current;
    if (rail && !rail.querySelector(":focus-visible")) rail.scrollTop = 0;
  }, [selected, home]);
  // ...and when focus leaves the rail.
  function onBlur(e: React.FocusEvent<HTMLElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) e.currentTarget.scrollTop = 0;
  }

  return (
    <aside ref={ref} className="rail reveal" style={{ ["--i" as string]: 2 }} aria-labelledby="body-name" inert={covered} onBlur={onBlur} data-obstacle data-backing>
      {home ? <p className="label-mono rail-kicker">Selected</p> : (
        <button type="button" className="label-mono rail-kicker rail-home" onClick={(e) => {
          // It goes with the click: the focus moves on to the list, at the body selected (a spacecraft isn't in it).
          const list = e.currentTarget.parentElement!.querySelector(".body-list")!;
          (list.querySelector<HTMLElement>("[aria-current]") ?? list.querySelector("button")!).focus();
          goHome();
        }}><span aria-hidden="true">←</span> <span className="rail-home-name">Solar system</span></button>
      )}
      <UnitsSwitch />
      <h2 className={`body-name${isCraft(selected) ? " is-craft" : ""}`} id="body-name">{selected}</h2>
      {isCraft(selected) ? <CraftReadouts id={selected} /> : <><Readouts id={selected} /><PhotoRow key={selected} id={selected} /></>}
      <div className="rail-actions">
        <button type="button" className="rail-action details-btn" onClick={() => setState({ sheet: "details", photo: null })}>Details</button>
        {wide && goSurface}
      </div>
      <ul className="body-list" aria-label="Fly to">
        {BODIES.map((b, i) => (
          <li key={b.id}>
            <button type="button" aria-current={b.id === selected ? "true" : undefined} onClick={() => selectBody(b.id)}>
              <span className="globe" style={{ ["--i" as string]: i }} aria-hidden="true" /><span className="body-list-name">{b.id}</span>
            </button>
          </li>
        ))}
      </ul>
      {!wide && goSurface}
    </aside>
  );
}

/** A spacecraft's readouts, or why it has none at the time on the clock. */
function CraftReadouts({ id }: { id: CraftId }) {
  const gap = useCraftGap(id);
  return gap === null ? <Readouts id={id} /> : <CraftGap text={gap} />;
}
