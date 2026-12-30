import { useEffect, useState } from "react";

const EARTH = () => 1000 - (Date.now() % 1000);
/** Re-renders once per wall-clock second, or whenever left() (a function that stays the same) says the next one is due. */
export function useSecondTick(left: () => number = EARTH) {
  const [, set] = useState(0);
  useEffect(() => {
    let id = 0;
    const loop = () => {
      set((n) => n + 1);
      id = window.setTimeout(loop, left());
    };
    id = window.setTimeout(loop, left());
    return () => window.clearTimeout(id);
  }, [left]);
}
