import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { cssMs } from "../lib/duration";
import { motion } from "../scene/motion";
import { getState, setState, useStore, type Sheet as SheetName } from "../state/store";

// The opener of the open sheet, kept here so a sheet that replaces another hands focus back to it.
let opener: HTMLElement | null = null;

/** The sheet to show: the open one, or for as long as it takes to slide out, the one just closed. */
export function useSheet() {
  const open = useStore((s) => s.sheet);
  const [shown, setShown] = useState<SheetName>(open);
  if (open && open !== shown) setShown(open);
  useEffect(() => {
    if (open || !shown) return;
    const t = window.setTimeout(() => setShown(null), motion.reduced ? 0 : cssMs("--dur-panel", 350));
    return () => clearTimeout(t);
  }, [open, shown]);
  return open ?? shown;
}

/** Clear of the sheet's edges when it opens at a photo: the focus ring, and --space-2. */
const EDGE = 8;

/** Side sheet on tablet and desktop, bottom sheet on phones. Escape closes it. */
export function Sheet({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) {
  const close = useRef<HTMLButtonElement>(null), body = useRef<HTMLDivElement>(null);
  const leaving = useStore((s) => s.sheet === null);
  // Each time it opens, also when it's opened again on its way out. Focus goes back as it starts to close,
  // not once it's gone: it can't be used while it slides out.
  useEffect(() => {
    if (leaving) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && !active.closest(".sheet")) opener = active;
    // At its start (a photo picked in the rail), or at Close. Scrolled by hand: focus() would also scroll the
    // sheet itself, which is still off its place as it slides in.
    const start = body.current?.querySelector<HTMLElement>("[data-start]");
    (start ?? close.current)?.focus({ preventScroll: true });
    const box = body.current, item = start?.closest("li");
    // The whole photo with its caption in view, or if that doesn't fit, from its top.
    if (box) box.scrollTop = item ? Math.min(item.offsetTop - EDGE, item.offsetTop + item.offsetHeight + EDGE - box.clientHeight) : 0;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setState({ sheet: null });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // Only when the sheet closes; when another sheet replaces it, that one takes over the opener.
      if (getState().sheet !== null) return;
      const to = opener;
      opener = null;
      // The rail's thumbnails can go while the sheet is open (another body, a shorter window): Details stays.
      const there = to?.isConnected && to.getClientRects().length > 0;
      (there ? to : document.querySelector<HTMLElement>(".details-btn") ?? to)?.focus();
    };
  }, [leaving]);
  // More below the fold: the sheet's bottom line says so, as the rail's does (live.css).
  useEffect(() => {
    const box = body.current;
    if (!box) return;
    const mark = () => box.parentElement?.classList.toggle("is-folded", box.scrollHeight - box.scrollTop - box.clientHeight > 1);
    mark();
    box.addEventListener("scroll", mark, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mark);
    ro?.observe(box);
    // Its rows come and go (a switch, photos loading), which the box's own size doesn't show.
    const watch = new MutationObserver(() => { for (const el of box.children) ro?.observe(el); mark(); });
    watch.observe(box, { childList: true, subtree: true });
    for (const el of box.children) ro?.observe(el);
    return () => { box.removeEventListener("scroll", mark); ro?.disconnect(); watch.disconnect(); };
  }, []);
  return (
    <div className={`sheet${leaving ? " is-leaving" : ""}`} inert={leaving} role="dialog" aria-modal="false" aria-labelledby="sheet-title" data-obstacle>
      <div className="sheet-head">
        <div className="sheet-heading">
          {kicker && <p className="label-mono">{kicker}</p>}
          <h2 id="sheet-title" className="sheet-title">{title}</h2>
        </div>
        <button ref={close} type="button" className="sheet-close label-mono" onClick={() => setState({ sheet: null })}>Close</button>
      </div>
      <div ref={body} className="sheet-body">{children}</div>
    </div>
  );
}

/** True while the media query matches; re-renders when it changes. */
export function useMedia(query: string) {
  const subscribe = useCallback((cb: () => void) => {
    const m = matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

export const WIDE = "(min-width: 768px)";

/**
 * True while an open sheet covers the rail: from 768 px up the 360 px side sheet hides all of it.
 * The rail is then made inert, so Tab doesn't walk through buttons nobody can see (WCAG 2.4.11).
 */
export function useRailCovered() {
  const open = useStore((s) => s.sheet !== null);
  const wide = useMedia(WIDE);
  return open && wide;
}
