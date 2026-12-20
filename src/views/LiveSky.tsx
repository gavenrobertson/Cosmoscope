import { Scene } from "../scene/Scene";
import { LabelLayer } from "../scene/LabelLayer";
import { Masthead } from "../ui/Masthead";
import { Clock } from "../ui/Clock";
import { NowRuler } from "../ui/NowRuler";
import { BodyRail } from "../ui/BodyRail";
import { Sheet } from "../ui/Sheet";
import { Placeholder } from "../ui/Placeholder";
import { ViewControls } from "../ui/ViewControls";
import { MotionSwitch } from "../ui/MotionSwitch";
import { useStore } from "../state/store";
import "./live.css";

/** The scene's scale note: bottom-right from 768 px up; on phones, the last paragraph of the Details and About sheets. */
const SCALE_NOTE = "Heliocentric, ecliptic plane. Distances on a square-root scale; planet sizes enlarged.";

/** Home: the live solar system, the clock, the Now Ruler and the selected body. */
export function LiveSky() {
  const sheet = useStore((s) => s.sheet);
  return (
    <>
    {/* Before <main>, so it's the page's banner landmark; placed over the view like the rest (live.css). */}
    <Masthead source="astronomy-engine" />
    <main className="live">
      {/* Focused when the view changes (src/App.tsx). Copy: the Home headline in docs/copy.md, once written. */}
      <h1 className="visually-hidden" id="page-title" tabIndex={-1}>Cosmoscope</h1>
      <LabelLayer />
      <BodyRail />
      {/* After the rail: the 3D view is the tab stop after the Fly to list, then its View buttons. */}
      <Scene />
      <ViewControls />
      <Clock />
      <p className="scale-note label-mono" data-backing>{SCALE_NOTE}</p>
      <NowRuler />
      {sheet === "layers" && (
        <Sheet title="Layers">
          <MotionSwitch />
          <Placeholder name="Spacecraft" note="Toggle: Voyager 1 & 2, Parker, JWST, Mars orbiters at JPL Horizons positions" />
          <Placeholder name="Light delay" note="Toggle: pulse from the selected body to Earth at true relative speed" />
        </Sheet>
      )}
      {sheet === "details" && <DetailsSheet />}
      {sheet === "about" && <AboutSheet scaleNote />}
    </main>
    </>
  );
}

/** Titled with the body it covers in the rail. Its own component, so a new selection doesn't re-render the scene. */
function DetailsSheet() {
  const selected = useStore((s) => s.selected);
  return (
    <Sheet title={selected} kicker="Details">
      {/* At every width: the rail shows only the readouts (docs/plans/rail-redesign.md). */}
      <Placeholder name="Headline sentence" note="Distance + light time for this second, from the data" />
      <Placeholder name="Photos of this body" note="NASA Image and Video Library grid, credited" />
      <Placeholder name="Position table" note="One row per day, today marked" />
      <p className="sheet-text sheet-scale-note">{SCALE_NOTE}</p>
    </Sheet>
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

/** Shared with the Mars view, which leaves the scale note out: nothing on that view is to the sky's scale. */
export function AboutSheet({ scaleNote = false }: { scaleNote?: boolean }) {
  return (
    <Sheet title="About">
      <Placeholder name="What this is" note="One paragraph, from docs/copy.md" />
      <Placeholder name="Data sources" note="astronomy-engine · JPL Horizons · NASA raw images · NASA Image Library, each with its timestamp" />
      <Placeholder name="Scale note" note="Square-root distances, enlarged planets; surface motion (Sun, clouds, bands) sped up so you can see it, and stopped with Motion in the Layers sheet" />
      <Credits />
      <p className="sheet-text affiliation">Not affiliated with or endorsed by NASA.</p>
      {scaleNote && <p className="sheet-text sheet-scale-note">{SCALE_NOTE}</p>}
    </Sheet>
  );
}
