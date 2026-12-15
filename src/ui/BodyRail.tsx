import { BODIES } from "../lib/astro";
import { selectBody, setState, useStore } from "../state/store";
import { navigate } from "../state/router";
import { Placeholder } from "./Placeholder";
import { Readouts } from "./Readouts";
import { UnitsSwitch } from "./UnitsSwitch";

/** Selected body: right rail on tablet and desktop, top block on phones. */
export function BodyRail() {
  const selected = useStore((s) => s.selected);
  return (
    <aside className="rail reveal" style={{ ["--i" as string]: 2 }} aria-labelledby="body-name" data-obstacle data-backing>
      <p className="label-mono">Selected</p>
      <h2 className="body-name" id="body-name">{selected}</h2>
      <Placeholder className="ph-headline" name="Headline sentence" note="Distance + light time for this second, from the data" />
      <Readouts id={selected} />
      <Placeholder className="ph-photos" name="Photos of this body" note="NASA Image and Video Library: 3 thumbnails, credit, link to all" />
      <div className="rail-actions">
        {selected === "Mars" && (
          <button type="button" className="rail-action" onClick={() => navigate("/mars")}>Go to surface →</button>
        )}
        <button type="button" className="rail-action details-btn" onClick={() => setState({ sheet: "details" })}>Details</button>
        <UnitsSwitch />
      </div>
      <ul className="body-list" aria-label="Fly to">
        {BODIES.map((b) => (
          <li key={b.id}>
            <button type="button" aria-pressed={b.id === selected} onClick={() => selectBody(b.id)}>{b.id}</button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
