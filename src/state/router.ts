// Minimal path router: "/" is the live sky, "/mars" the Mars surface. Query: ?body=Mars.
import { isBodyId } from "../lib/astro";
import { getState, selectBody, setState } from "./store";
import type { View } from "./store";

const viewFor = (path: string): View => (path.replace(/\/+$/, "") === "/mars" ? "mars" : "sky");

export function navigate(path: string) {
  history.pushState(null, "", path);
  setState({ view: viewFor(path), sheet: null });
}

/** Read the URL once at boot, then keep ?body= in sync with the selection. */
export function initRouter() {
  const params = new URLSearchParams(location.search);
  setState({ view: viewFor(location.pathname) });
  const body = params.get("body");
  if (isBodyId(body)) selectBody(body, true, true);
  window.addEventListener("popstate", () => setState({ view: viewFor(location.pathname), sheet: null }));
  let last = getState().selected;
  const sync = () => {
    const s = getState();
    if (s.selected === last || s.view !== "sky") return;
    last = s.selected;
    const p = new URLSearchParams(location.search);
    p.set("body", s.selected);
    history.replaceState(null, "", `${location.pathname}?${p}`);
  };
  return sync;
}
