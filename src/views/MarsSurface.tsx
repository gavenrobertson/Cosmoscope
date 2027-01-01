import { useLayoutEffect, useState } from "react";
import { Masthead } from "../ui/Masthead";
import { useSheet } from "../ui/Sheet";
import { ViewControls } from "../ui/ViewControls";
import { MarsScene } from "../mars/MarsScene";
import { RoverClock } from "../mars/RoverClock";
import { usePhotoLoader } from "../mars/photos";
import { RoverDetails } from "../mars/RoverPhotos";
import { useRover } from "../mars/rovers";
import { RoverRail } from "../mars/RoverRail";
import { SolRuler } from "../mars/SolRuler";
import { enterMars, leaveMars } from "../mars/time";
import type { Ground } from "../mars/ground";
import { AboutSheet } from "./LiveSky";
import "./live.css";
import "./mars.css";

/** Mars: the ground round one of the rovers, its whole route, and the rover where NASA last reported it (docs/plans/mars-surface.md, curiosity.md). */
export function MarsSurface() {
  const sheet = useSheet(), { id, name } = useRover();
  const [ground, setGround] = useState<Ground | null>(null);
  useLayoutEffect(() => { enterMars(); return leaveMars; }, []);
  usePhotoLoader();
  return (
    <>
    {/* What's worked out for this second: the rover's clock, its light, and how far off it is. */}
    <Masthead source="astronomy-engine" />
    <main className="live mars">
      <h1 className="visually-hidden" id="page-title" tabIndex={-1}>{name}, Mars surface</h1>
      <RoverClock />
      <RoverRail stops={ground?.stops ?? null} />
      <MarsScene ground={ground} onGround={setGround} />
      <ViewControls off={!ground} />
      <SolRuler stops={ground?.stops ?? null} />
      {sheet === "details" && <RoverDetails stops={ground?.stops ?? null} />}
      {sheet === "about" && (
        <AboutSheet>
          <section className="sheet-section" aria-labelledby="about-ground">
            <h3 className="label-mono" id="about-ground">This view</h3>
            <p className="sheet-text">The ground is measured, not drawn: heights every 20 metres (40 on phones) from stereo pictures taken in orbit, at true scale. The picture on it is black and white, tinted with Mars&rsquo;s color, and the light falls from where the Sun is there at the time on the clock. A little of the afternoon it was taken in is still in it.{id === "curiosity" && " It\u2019s joined from several, and a faint edge shows where some of them meet."}</p>
            <p className="sheet-text">{name} and its route are where NASA&rsquo;s rover map last put them. On a sol it drove, it&rsquo;s shown where it stopped. The rover is far too small to see from here, so it&rsquo;s marked with a square.</p>
            <p className="sheet-text">A sol is a day on Mars: 24 hours 40 minutes of ours. They&rsquo;re counted from the landing, and the big clock splits each into 24 hours of its own, as the mission&rsquo;s does. Drag the ruler, or pick a place on the route, to go back to another sol at the same time of day. Taller ticks are sols it drove.</p>
            {id === "perseverance"
              ? <p className="sheet-text">Heights and picture: <a href="https://doi.org/10.5066/P906QQT8">USGS</a>, from NASA/JPL-Caltech/MSSS Context Camera images. Route and photos: NASA/JPL-Caltech, the photos with those who run each camera.</p>
              : <p className="sheet-text">Heights and picture: Fred J. Calef III and Timothy Parker, NASA/JPL-Caltech, <a href="https://astrogeology.usgs.gov/search/map/mars_msl_gale_merged_dem_1m">published by USGS</a>, from images by the University of Arizona, MSSS and ESA/DLR/FU Berlin. Route and photos: NASA/JPL-Caltech, the color ones with MSSS.</p>}
          </section>
        </AboutSheet>
      )}
    </main>
    </>
  );
}
