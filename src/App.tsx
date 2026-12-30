import { useEffect, useRef } from "react";
import { startSound } from "./audio/engine";
import { ROVERS } from "./mars/rovers";
import { initRouter } from "./state/router";
import { getState, loadCrafts, subscribe, useStore } from "./state/store";
import { LiveSky } from "./views/LiveSky";
import { MarsSurface } from "./views/MarsSurface";

// Once, before the first render.
subscribe(initRouter());
startSound();
if (getState().layers.spacecraft) loadCrafts(); // left on last time

export function App() {
  const view = useStore((s) => s.view), rover = useStore((s) => s.rover), page = view === "sky" ? view : rover;
  const shown = useRef(page);
  useEffect(() => {
    document.title = view === "sky" ? "Cosmoscope" : `${ROVERS[rover].name}, Mars surface · Cosmoscope`;
    // On a view change (not the first load) the old view's focus is gone: move it to the new view,
    // to the way back to the surface if it's there, else to the page heading (WCAG 2.4.3).
    if (shown.current === page) return;
    shown.current = page;
    // The sky's UI is held (visibility hidden) until its reveal starts (base.css), and a hidden element
    // can't take focus: try once a frame until it does, for at most a few seconds, and only while nothing
    // else has taken it meanwhile.
    let frame = 0, tries = 0;
    const place = () => {
      const to = (view === "sky" ? document.querySelector<HTMLElement>(".go-surface") : null) ?? document.getElementById("page-title");
      to?.focus();
      const idle = !document.activeElement || document.activeElement === document.body;
      if (to && idle && ++tries < 300) frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [view, rover, page]);
  return view === "mars" ? <MarsSurface key={rover} /> : <LiveSky />;
}
