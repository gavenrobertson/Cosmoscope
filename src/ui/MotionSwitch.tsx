import { useMotion } from "../scene/motion";
import { setMotionOff } from "../state/store";

/**
 * Stops the scene's own motion (the Sun's surface, the clouds, the bands) from the page, as the system's
 * reduced-motion setting does; the clock and the positions keep going. The same pattern as the Sound
 * switch: the state is in the words, which are also its name (WCAG 2.5.3). The system setting wins: the switch then reads off and can't be
 * used, and says why (aria-disabled, so it stays in the tab order and the reason is heard).
 */
export function MotionSwitch() {
  const state = useMotion();
  const system = state === "system";
  return (
    <div className="motion-switch">
      <button
        type="button"
        className="motion-btn label-mono"
        aria-pressed={state === "on"}
        aria-disabled={system || undefined}
        aria-describedby={system ? "motion-system" : undefined}
        onClick={() => { if (!system) setMotionOff(state === "on"); }}
      >
        {/* The ring goes round the words (live.css), not the 48 px hit area, which reaches into the next row. */}
        <span>Motion {state === "on" ? "on" : "off"}</span>
      </button>
      {system && <p className="sheet-text" id="motion-system">Your device asks for reduced motion.</p>}
    </div>
  );
}
