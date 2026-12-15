import { useEffect, useState } from "react";

/** Re-renders once per wall-clock second. */
export function useSecondTick() {
  const [, set] = useState(0);
  useEffect(() => {
    let id = 0;
    const loop = () => {
      set((n) => n + 1);
      id = window.setTimeout(loop, 1000 - (Date.now() % 1000));
    };
    id = window.setTimeout(loop, 1000 - (Date.now() % 1000));
    return () => window.clearTimeout(id);
  }, []);
}
