import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/300.css";
import "@fontsource/barlow-condensed/400.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/martian-mono/400.css";
import "./styles/tokens.css";
import "./styles/base.css";
import { App } from "./App";
import { initRouter } from "./state/router";
import { subscribe } from "./state/store";
import { startSound } from "./audio/engine";

subscribe(initRouter());
startSound();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
