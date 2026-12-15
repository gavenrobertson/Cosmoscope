import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { setState } from "../state/store";

/** Side sheet on tablet and desktop, bottom sheet on phones. Escape closes it. */
export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setState({ sheet: null });
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); prev?.focus(); };
  }, []);
  return (
    <div className="sheet" role="dialog" aria-modal="false" aria-labelledby="sheet-title" data-obstacle>
      <div className="sheet-head">
        <h2 id="sheet-title" className="sheet-title">{title}</h2>
        <button ref={close} type="button" className="sheet-close label-mono" onClick={() => setState({ sheet: null })}>Close</button>
      </div>
      <div className="sheet-body">{children}</div>
    </div>
  );
}
