import { useEffect, useRef, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { getState, setState, useStore } from "../state/store";

// The opener of the open sheet, kept here so a sheet that replaces another hands focus back to it.
let opener: HTMLElement | null = null;

/** Side sheet on tablet and desktop, bottom sheet on phones. Escape closes it. */
export function Sheet({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    const prev = active && active !== document.body && !active.closest(".sheet") ? active : opener;
    opener = prev;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setState({ sheet: null });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // Only when the sheet closes; when another sheet replaces it, that one takes over the opener.
      if (getState().sheet === null) { opener = null; prev?.focus(); }
    };
  }, []);
  return (
    <div className="sheet" role="dialog" aria-modal="false" aria-labelledby="sheet-title" data-obstacle>
      <div className="sheet-head">
        <div className="sheet-heading">
          {kicker && <p className="label-mono">{kicker}</p>}
          <h2 id="sheet-title" className="sheet-title">{title}</h2>
        </div>
        <button ref={close} type="button" className="sheet-close label-mono" onClick={() => setState({ sheet: null })}>Close</button>
      </div>
      <div className="sheet-body">{children}</div>
    </div>
  );
}

const WIDE = "(min-width: 768px)";
const subscribeWide = (cb: () => void) => { const m = matchMedia(WIDE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };

/**
 * True while an open sheet covers the rail: from 768 px up the 360 px side sheet hides all of it.
 * The rail is then made inert, so Tab doesn't walk through buttons nobody can see (WCAG 2.4.11).
 */
export function useRailCovered() {
  const open = useStore((s) => s.sheet !== null);
  const wide = useSyncExternalStore(subscribeWide, () => matchMedia(WIDE).matches);
  return open && wide;
}
