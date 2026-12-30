// Minimal path router: "/" is the live sky, "/mars" Perseverance's surface, "/mars/curiosity" Curiosity's. Query: ?body=Mars, ?body=voyager-1.
import type { MouseEvent } from "react";
import { idFromLink, linkName } from "../lib/astro";
import { getState, selectBody, setState } from "./store";
import type { State } from "./store";

function viewFor(path: string): Pick<State, "view" | "rover"> {
  const at = path.replace(/\/+$/, "").toLowerCase();
  return { view: at === "/mars" || at === "/mars/curiosity" ? "mars" : "sky", rover: at === "/mars/curiosity" ? "curiosity" : "perseverance" };
}

export function navigate(path: string) {
  history.pushState(null, "", path);
  setState({ ...viewFor(path), sheet: null });
}

/**
 * onClick for in-app links: a plain click navigates without a reload; a modified click
 * (new tab or window, download) is left to the browser.
 */
export function followLink(e: MouseEvent<HTMLAnchorElement>) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(e.currentTarget.getAttribute("href")!);
}

/** Read the URL once at boot, then keep ?body= in sync with the body the camera is at; none for the whole system. */
export function initRouter() {
  const params = new URLSearchParams(location.search);
  setState({ ...viewFor(location.pathname) });
  const body = params.get("body");
  if (body !== null) {
    // Links are typed by hand: ?body=saturn finds Saturn and the URL is rewritten to the canonical name;
    // an unknown name is dropped from the URL rather than left there doing nothing.
    const id = idFromLink(body);
    if (id) { selectBody(id, true, true); params.set("body", linkName(id)); } else params.delete("body");
    const q = params.toString();
    history.replaceState(null, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
  }
  window.addEventListener("popstate", () => setState({ ...viewFor(location.pathname), sheet: null }));
  // Compared with the URL itself: Back, and the Mars view's link, bring one that names a body the camera has left.
  const sync = () => {
    const s = getState(), p = new URLSearchParams(location.search), body = s.flight.home ? null : linkName(s.selected);
    if (s.view !== "sky" || p.get("body") === body) return;
    if (body) p.set("body", body); else p.delete("body");
    const q = p.toString();
    history.replaceState(null, "", `${location.pathname}${q ? `?${q}` : ""}`);
  };
  return sync;
}
