import { Component, StrictMode, Suspense, lazy, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/300.css";
import "@fontsource/barlow-condensed/400.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/martian-mono/400.css";
import "./styles/tokens.css";
import "./styles/base.css";
import { beginLoading, failLoading, fileIn } from "./state/arrival";
import { Loader } from "./ui/Loader";

// The remembered Motion switch, before anything draws (src/state/store.ts reads the same key).
try { if (localStorage.getItem("cosmoscope.motion") === "off") document.documentElement.dataset.motion = "off"; } catch { /* storage blocked */ }

// The loading screen first; the app (three.js is most of it) arrives behind it, as the first file it counts.
if (!/^\/mars\/*$/.test(location.pathname)) beginLoading();
const App = lazy(() => import("./App").then((m) => { fileIn("app"); return { default: m.App }; }, (e) => {
  console.error("The app didn't load", e);
  failLoading();
  return { default: () => <></> };
}));

/** Anything that stops the app from drawing (no WebGL, say) ends in the loading screen's message, not a blank page. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error("The app stopped", e); failLoading(); }
  render() { return this.state.failed ? null : this.props.children; }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Guard><Suspense fallback={null}><App /></Suspense></Guard>
    <Loader />
  </StrictMode>
);
