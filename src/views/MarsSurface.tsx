import { Masthead } from "../ui/Masthead";
import { Sheet } from "../ui/Sheet";
import { Placeholder } from "../ui/Placeholder";
import { navigate } from "../state/router";
import { useStore } from "../state/store";
import { AboutSheet } from "./LiveSky";
import "./live.css";
import "./mars.css";

/** Mars: Perseverance at Jezero crater, the sol clock and today's raw photos. Same grammar as the live sky. */
export function MarsSurface() {
  const sheet = useStore((s) => s.sheet);
  return (
    <div className="live mars">
      <Placeholder className="mars-terrain" name="Jezero crater terrain (3D)" note="Orbital imagery draped on elevation; pin at Perseverance's last reported position; photo pins where each was taken" />
      <Masthead source="NASA raw images" />
      <button type="button" className="back-link label-mono" onClick={() => navigate("/")} data-obstacle>← Solar system</button>
      <aside className="rail" aria-label="Selected photo" data-obstacle>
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
    </div>
  );
}
