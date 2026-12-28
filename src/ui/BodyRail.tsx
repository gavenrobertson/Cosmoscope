import { useEffect, useRef } from "react";
import { BODIES, isCraft, type CraftId } from "../lib/astro";
import { goHome, selectBody, setState, useStore } from "../state/store";
import { followLink } from "../state/router";
import { PhotoRow } from "./Photos";
import { Readouts } from "./Readouts";
import { CraftGap, useCraftGap } from "./SpacecraftLayer";
import { useRailCovered } from "./Sheet";
import { UnitsSwitch } from "./UnitsSwitch";

/**
 * Selected body: right rail on tablet and desktop, top block on phones (docs/plans/rail-redesign.md).
 * MI · KM ends the "Selected" line, which is the way back to the whole system while the camera is at a body
 * (docs/plans/planet-picker.md). Details sits in the actions row from 768 px up (first, then Go to surface),
 * and on the name's line on phones, where the actions row is left only for Mars's Go to surface. Each control is rendered once and
 * placed by CSS grid (live.css), so crossing a breakpoint (rotating a phone) never remounts it and focus stays.
 */
export function BodyRail() {
  const selected = useStore((s) => s.selected);
  const covered = useRailCovered();
  const surface = selected === "Mars", home = useStore((s) => s.flight.home);
  const ref = useRef<HTMLElement>(null);

  // Where the rail scrolls (short windows, live.css), its fold cue: is-folded while more is below the fold.
  useEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    const mark = () => rail.classList.toggle("is-folded",
      getComputedStyle(rail).overflowY === "auto" && rail.scrollHeight - rail.scrollTop - rail.clientHeight > 1);
    mark();
    rail.addEventListener("scroll", mark, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mark);
    ro?.observe(rail);
    for (const el of rail.children) ro?.observe(el);
    return () => { rail.removeEventListener("scroll", mark); ro?.disconnect(); };
  }, [selected, home]);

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
        {/* Details first: on phones it sits on the name's line, above Go to surface, so focus follows the layout. */}
        <button type="button" className="rail-action details-btn" onClick={() => setState({ sheet: "details", photo: null })}>Details</button>
        {surface && <a href="/mars" className="rail-action go-surface" onClick={followLink}>Go to surface <span aria-hidden="true">→</span></a>}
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
    </aside>
  );
}

/** A spacecraft's readouts, or why it has none at the time on the clock. */
function CraftReadouts({ id }: { id: CraftId }) {
  const gap = useCraftGap(id);
  return gap === null ? <Readouts id={id} /> : <CraftGap text={gap} />;
}
