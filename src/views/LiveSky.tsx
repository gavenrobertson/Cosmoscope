import { Scene } from "../scene/Scene";
import { LabelLayer } from "../scene/LabelLayer";
import { Masthead } from "../ui/Masthead";
import { Clock } from "../ui/Clock";
import { NowRuler } from "../ui/NowRuler";
import { BodyRail } from "../ui/BodyRail";
import { Headline } from "../ui/Headline";
import { Sheet, useSheet } from "../ui/Sheet";
import { Placeholder } from "../ui/Placeholder";
import { ViewControls } from "../ui/ViewControls";
import { MotionSwitch } from "../ui/MotionSwitch";
import { useStore } from "../state/store";
import "./live.css";

/** The scene's scale note: bottom-right from 768 px up; on phones, the last paragraph of the Details sheet. */
const SCALE_NOTE = "Heliocentric, ecliptic plane. Distances on a square-root scale; planet sizes enlarged.";

/** Home: the live solar system, the clock, the Now Ruler and the selected body. */
export function LiveSky() {
  const sheet = useSheet();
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
      <p className="scale-note label-mono reveal" style={{ ["--i" as string]: 3 }} data-backing>{SCALE_NOTE}</p>
      <NowRuler />
      {sheet === "layers" && (
        <Sheet title="Layers">
          <MotionSwitch />
          <Placeholder name="Spacecraft" note="Toggle: Voyager 1 & 2, Parker, JWST, Mars orbiters at JPL Horizons positions" />
          <Placeholder name="Light delay" note="Toggle: pulse from the selected body to Earth at true relative speed" />
        </Sheet>
      )}
      {sheet === "details" && <DetailsSheet />}
      {sheet === "about" && <AboutSheet sky />}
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
      <Headline id={selected} />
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

/** Shared with the Mars view, which leaves the sky's scale out: nothing on that view is drawn to it. */
export function AboutSheet({ sky = false }: { sky?: boolean }) {
  return (
    <Sheet title="About">
      <p className="sheet-text about-lead">A real-time 3D solar system explorer. Everything is where it is right now.</p>
      <section className="about-section" aria-labelledby="about-positions">
        <h3 className="label-mono" id="about-positions">Positions</h3>
        <p className="sheet-text">Computed in your browser for the second on the clock, with <a href="https://github.com/cosinekitty/astronomy">astronomy-engine</a>. Each planet also faces the way it really does, except Venus, whose map is its clouds, and Jupiter and Saturn, whose maps are mosaics, so their storms aren&rsquo;t at their real longitudes.</p>
      </section>
      {sky && (
        <section className="about-section" aria-labelledby="about-scale">
          <h3 className="label-mono" id="about-scale">Scale and motion</h3>
          <p className="sheet-text">{SCALE_NOTE}</p>
          <p className="sheet-text">The Sun&rsquo;s surface, Earth&rsquo;s clouds and Jupiter&rsquo;s bands move faster than they really do, so you can see it. Motion, in the Layers sheet, stops them.</p>
        </section>
      )}
      <Credits />
      <p className="sheet-text affiliation">Not affiliated with or endorsed by NASA.</p>
    </Sheet>
  );
}
