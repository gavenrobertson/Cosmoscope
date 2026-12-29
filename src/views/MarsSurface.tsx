import { useState } from "react";
import { Masthead } from "../ui/Masthead";
import { useSheet } from "../ui/Sheet";
import { ViewControls } from "../ui/ViewControls";
import { MarsScene } from "../mars/MarsScene";
import { RoverRail } from "../mars/RoverRail";
import type { Ground } from "../mars/ground";
import { AboutSheet } from "./LiveSky";
import "./live.css";
import "./mars.css";

/** Mars: the ground round Perseverance, its whole route, and the rover where NASA last reported it (docs/plans/mars-surface.md). */
export function MarsSurface() {
  const sheet = useSheet();
  const [ground, setGround] = useState<Ground | null>(null);
  return (
    <>
    {/* No source until the clock and photos are in: the masthead makes no live claim before then. */}
    <Masthead />
    <main className="live mars">
      <h1 className="visually-hidden" id="page-title" tabIndex={-1}>Mars surface</h1>
      <RoverRail stops={ground?.stops ?? null} />
      <MarsScene ground={ground} onGround={setGround} />
      <ViewControls />
      {sheet === "about" && (
        <AboutSheet>
          <section className="sheet-section" aria-labelledby="about-ground">
            <h3 className="label-mono" id="about-ground">This view</h3>
            <p className="sheet-text">The ground is measured, not drawn: heights every 20 metres (40 on phones) from stereo pictures taken in orbit, at true scale. The picture on it is black and white, tinted with Mars&rsquo;s color, and the light falls from where the Sun is there now. A little of the afternoon it was taken in is still in it.</p>
            <p className="sheet-text">Perseverance and its route are where NASA&rsquo;s rover map last put them. The rover is far too small to see from here, so it&rsquo;s marked with a square.</p>
            <p className="sheet-text">Heights and picture: <a href="https://doi.org/10.5066/P906QQT8">USGS</a>, from NASA/JPL-Caltech/MSSS Context Camera images. Route: NASA/JPL-Caltech.</p>
          </section>
        </AboutSheet>
      )}
    </main>
    </>
  );
}
