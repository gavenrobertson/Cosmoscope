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
      <p className="scale-note label-mono" data-backing>Heliocentric, ecliptic plane. Distances on a square-root scale; planet sizes enlarged.</p>
      <NowRuler />
      {sheet === "layers" && (
        <Sheet title="Layers">
          <Placeholder name="Spacecraft" note="Toggle: Voyager 1 & 2, Parker, JWST, Mars orbiters at JPL Horizons positions" />
          <Placeholder name="Light delay" note="Toggle: pulse from the selected body to Earth at true relative speed" />
        </Sheet>
      )}
      {sheet === "details" && (
        <Sheet title="Details">
          {/* Phones only: the rail there shows the readouts instead. (Short desktop windows open this sheet too, for the photos; their rail keeps its headline.) */}
          <Placeholder className="phone-only" name="Headline sentence" note="Distance + light time for this second, from the data" />
          <Placeholder name="Photos of this body" note="NASA Image and Video Library grid, credited" />
          <Placeholder name="Position table" note="One row per day, today marked" />
        </Sheet>
      )}
      {sheet === "about" && <AboutSheet />}
    </div>
  );
}

const SSS = <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>;
const CCBY = <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>;

/** Where every map on screen comes from (docs/plans/planet-detail.md). */
function Credits() {
  return (
    <section className="credits" aria-labelledby="credits-title">
      <h3 className="label-mono" id="credits-title">Planet maps</h3>
      <dl>
        <dt>Earth</dt>
        <dd>NASA Blue Marble Next Generation, the map for the month shown. City lights: NASA Black Marble 2016. Clouds, relief and oceans: {SSS}, {CCBY}.</dd>
        <dt>Mars</dt>
        <dd>{SSS}, from Viking imagery, {CCBY}. Relief: NASA MOLA elevation, exaggerated three times.</dd>
        <dt>Mercury</dt>
        <dd>{SSS}, from MESSENGER imagery, {CCBY}. Relief: USGS MESSENGER elevation model, exaggerated one and a half times.</dd>
        <dt>Sun, Venus, Jupiter, Saturn, Uranus, Neptune, stars</dt>
        <dd>{SSS}, from NASA and ESO imagery, {CCBY}.</dd>
      </dl>
    </section>
  );
}

export function AboutSheet() {
  return (
    <Sheet title="About">
      <Placeholder name="What this is" note="One paragraph, from docs/copy.md" />
      <Placeholder name="Data sources" note="astronomy-engine · JPL Horizons · NASA raw images · NASA Image Library, each with its timestamp" />
      <Placeholder name="Scale note" note="Square-root distances, enlarged planets; surface motion (Sun, clouds, bands) sped up so you can see it" />
      <Credits />
      <Placeholder name="Not affiliated with NASA" note="Required line, from docs/copy.md" />
    </Sheet>
  );
}
