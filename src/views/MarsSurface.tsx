import { Masthead } from "../ui/Masthead";
import { Sheet, useSheet } from "../ui/Sheet";
import { Placeholder } from "../ui/Placeholder";
import { useRailCovered } from "../ui/Sheet";
import { followLink } from "../state/router";
import { useStore } from "../state/store";
import { linkName } from "../lib/astro";
import { AboutSheet } from "./LiveSky";
import "./live.css";
import "./mars.css";

/** Mars: Perseverance at Jezero crater, the sol clock and today's raw photos. Same grammar as the live sky. */
export function MarsSurface() {
  const sheet = useSheet();
  const selected = useStore((s) => s.selected);
  const covered = useRailCovered();
  return (
    <>
    {/* No source until the raw-image feed is wired: the masthead makes no live claim for placeholders.
        Before <main>, so it's the page's banner landmark. */}
    <Masthead />
    <main className="live mars">
      <h1 className="visually-hidden" id="page-title" tabIndex={-1}>Mars surface</h1>
      <Placeholder className="mars-terrain" name="Jezero crater terrain (3D)" note="Orbital imagery draped on elevation; pin at Perseverance's last reported position; photo pins where each was taken" />
      <a href={`/?body=${linkName(selected)}`} className="back-link label-mono" onClick={followLink} data-obstacle><span aria-hidden="true">←</span> Solar system</a>
      <aside className="rail" aria-label="Selected photo" inert={covered} data-obstacle>
        <p className="label-mono">Selected photo</p>
        <Placeholder className="ph-photo" name="Photo" note="Full raw image, tap to enlarge" />
        <Placeholder name="Photo facts" note="Camera · Sol · UTC time · credit NASA/JPL-Caltech" />
      </aside>
      <section className="clock" aria-label="Sol clock" data-obstacle>
        <Placeholder className="ph-sol" name="Sol clock" note="Sol number (huge, amber at now) · Mars local time · UTC" />
      </section>
      <section className="ruler-wrap" aria-label="Photo strip" data-obstacle>
        <Placeholder className="ph-strip" name="Photo strip" note="Sol ruler; raw photos hang off the sol they were taken" />
      </section>
      {sheet === "about" && <AboutSheet />}
      {sheet && sheet !== "about" && <Sheet title="Sheet"><Placeholder name="Not used on this view" /></Sheet>}
    </main>
    </>
  );
}
