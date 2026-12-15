import { Scene } from "../scene/Scene";
import { LabelLayer } from "../scene/LabelLayer";
import { Masthead } from "../ui/Masthead";
import { Clock } from "../ui/Clock";
import { NowRuler } from "../ui/NowRuler";
import { BodyRail } from "../ui/BodyRail";
import { Sheet } from "../ui/Sheet";
import { Placeholder } from "../ui/Placeholder";
import { useStore } from "../state/store";
import "./live.css";

/** Home: the live solar system, the clock, the Now Ruler and the selected body. */
export function LiveSky() {
  const sheet = useStore((s) => s.sheet);
  return (
    <div className="live">
      <Scene />
      <LabelLayer />
      <Masthead source="astronomy-engine" />
      <BodyRail />
      <Clock />
      <p className="scale-note label-mono">Heliocentric, ecliptic plane. Distances on a square-root scale; planet sizes enlarged.</p>
      <NowRuler />
      {sheet === "layers" && (
        <Sheet title="Layers">
          <Placeholder name="Spacecraft" note="Toggle: Voyager 1 & 2, Parker, JWST, Mars orbiters at JPL Horizons positions" />
          <Placeholder name="Light delay" note="Toggle: pulse from the selected body to Earth at true relative speed" />
        </Sheet>
      )}
      {sheet === "details" && (
        <Sheet title="Details">
          <Placeholder name="Photos of this body" note="NASA Image and Video Library grid, credited" />
          <Placeholder name="Position table" note="One row per day, today marked" />
        </Sheet>
      )}
      {sheet === "about" && <AboutSheet />}
    </div>
  );
}

export function AboutSheet() {
  return (
    <Sheet title="About">
      <Placeholder name="What this is" note="One paragraph, from docs/copy.md" />
      <Placeholder name="Data sources" note="astronomy-engine · JPL Horizons · NASA raw images · NASA Image Library, each with its timestamp" />
      <Placeholder name="Scale note" note="Square-root distances, enlarged planets" />
      <Placeholder name="Credits" note="Textures: Solar System Scope (CC BY 4.0) / NASA. Art: Galileo, Trouvelot, Voyager 1" />
      <Placeholder name="Not affiliated with NASA" note="Required line, from docs/copy.md" />
    </Sheet>
  );
}
