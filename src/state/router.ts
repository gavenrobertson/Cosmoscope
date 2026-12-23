// Minimal path router: "/" is the live sky, "/mars" the Mars surface. Query: ?body=Mars, ?body=voyager-1.
import type { MouseEvent } from "react";
import { idFromLink, linkName } from "../lib/astro";
import { getState, selectBody, setState } from "./store";
import type { View } from "./store";

const viewFor = (path: string): View => (path.replace(/\/+$/, "") === "/mars" ? "mars" : "sky");

export function navigate(path: string) {
  history.pushState(null, "", path);
  setState({ view: viewFor(path), sheet: null });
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

/** Read the URL once at boot, then keep ?body= in sync with the selection. */
export function initRouter() {
  const params = new URLSearchParams(location.search);
  setState({ view: viewFor(location.pathname) });
  const body = params.get("body");
  if (body !== null) {
    // Links are typed by hand: ?body=saturn finds Saturn and the URL is rewritten to the canonical name;
    // an unknown name is dropped from the URL rather than left there doing nothing.
    const id = idFromLink(body);
    if (id) { selectBody(id, true, true); params.set("body", linkName(id)); } else params.delete("body");
    const q = params.toString();
    history.replaceState(null, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
  }
  window.addEventListener("popstate", () => setState({ view: viewFor(location.pathname), sheet: null }));
  let last = getState().selected;
  const sync = () => {
    const s = getState();
    if (s.selected === last || s.view !== "sky") return;
    last = s.selected;
    const p = new URLSearchParams(location.search);
    p.set("body", linkName(s.selected));
    history.replaceState(null, "", `${location.pathname}?${p}`);
  };
  return sync;
}
