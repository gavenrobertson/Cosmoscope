import { useStore } from "../state/store";
import { useSecondTick } from "../ui/useNow";
import { SOL_MS, solShown } from "./time";

/** Milliseconds to the next second of Mars's own time, which are 2.7 % longer than ours. */
const left = () => { const s = solShown() * 86400; return Math.max(1, (Math.floor(s) + 1 - s) * (SOL_MS / 86400)); };
/** Re-renders each Mars second, and when the clock is moved. */
export function useMarsSecond() {
  useSecondTick(left);
  useStore((s) => s.offsetMs);
}
/** The sol on the clock; re-renders only when it changes. */
export function useSol() {
  useSecondTick();
  return useStore(() => Math.floor(solShown()));
}
