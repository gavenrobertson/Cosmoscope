import { useMotion } from "../scene/motion";
import { setMotionOff } from "../state/store";
import { Switch } from "./Switch";

/**
 * Stops the scene's own motion (the Sun's surface, the clouds, the bands) from the page, as the system's
 * reduced-motion setting does; the clock and the positions keep going. The system setting wins: the switch then
 * reads off and can't be used, and says why.
 */
export function MotionSwitch() {
  const state = useMotion();
  const system = state === "system";
  return (
    <div className="switch">
      <Switch label="Motion" on={state === "on"} disabled={system} describedby={system ? "motion-system" : undefined} onClick={() => setMotionOff(state === "on")} />
      {system && <p className="sheet-text" id="motion-system">Your device asks for reduced motion.</p>}
    </div>
  );
}
