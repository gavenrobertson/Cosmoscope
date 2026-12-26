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
import { beginLoading, failLoading, fileIn, filePart } from "./state/arrival";
import { Loader } from "./ui/Loader";

// From here on this answers for what fails to load, not the page's own script (index.html).
declare global { interface Window { started?: boolean } }
window.started = true;

// The loading screen first; the app (three.js is most of it) arrives behind it, as the first file it counts.
if (!/^\/mars\/*$/.test(location.pathname)) beginLoading();

/** Reads the app's file once so its bytes count as they come; import() then takes it from the browser's cache. */
async function countApp() {
  const chunk = document.querySelector<HTMLMetaElement>('meta[name="app-chunk"]'); // none on the dev server
  if (!chunk) return;
  try {
    const reader = (await fetch(chunk.content)).body!.getReader();
    for (let got = 0, r = await reader.read(); !r.done; r = await reader.read()) filePart("app", (got += r.value.length) / Number(chunk.dataset.size));
  } catch { /* import() reports what went wrong */ }
}
const App = lazy(() => countApp().then(() => import("./App")).then((m) => { fileIn("app"); return { default: m.App }; }, (e) => {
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
