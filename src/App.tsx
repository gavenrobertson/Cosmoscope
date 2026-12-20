import { useEffect, useRef } from "react";
import { useStore } from "./state/store";
import { LiveSky } from "./views/LiveSky";
import { MarsSurface } from "./views/MarsSurface";

const TITLES = { sky: "Cosmoscope", mars: "Mars surface · Cosmoscope" };

export function App() {
  const view = useStore((s) => s.view);
  const shown = useRef(view);
  useEffect(() => {
    document.title = TITLES[view];
    // On a view change (not the first load) the old view's focus is gone: move it to the new view,
    // to the way back to the surface if it's there, else to the page heading (WCAG 2.4.3).
    if (shown.current === view) return;
    shown.current = view;
    const to = view === "sky" ? document.querySelector<HTMLElement>(".go-surface") : null;
    (to ?? document.getElementById("page-title"))?.focus();
  }, [view]);
  return view === "mars" ? <MarsSurface /> : <LiveSky />;
}
