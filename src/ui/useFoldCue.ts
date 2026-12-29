import { useEffect, type RefObject } from "react";

/** Where a rail scrolls (short windows, live.css), its fold cue: is-folded while more is below the fold. Looked at again when `on` changes. */
export function useFoldCue(ref: RefObject<HTMLElement | null>, ...on: unknown[]) {
  useEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    const mark = () => rail.classList.toggle("is-folded",
      getComputedStyle(rail).overflowY === "auto" && rail.scrollHeight - rail.scrollTop - rail.clientHeight > 1);
    mark();
    rail.addEventListener("scroll", mark, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mark);
    ro?.observe(rail);
    for (const el of rail.children) ro?.observe(el);
    return () => { rail.removeEventListener("scroll", mark); ro?.disconnect(); };
  }, [ref, ...on]);
}
