import type { Ref } from "react";

/**
 * The Layers sheet's switch: its name, then its state in words and as a track with a knob. The words are its name to
 * assistive tech and speech users alike ("Motion on", WCAG 2.5.3). When it can't be used it stays in the tab order,
 * so the reason (describedby) is heard.
 */
export function Switch({ label, on, onClick, disabled = false, describedby, ref }: { label: string; on: boolean; onClick: () => void; disabled?: boolean; describedby?: string; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button ref={ref} type="button" className="switch-btn label-mono" aria-pressed={on} aria-disabled={disabled || undefined} aria-describedby={describedby} onClick={() => { if (!disabled) onClick(); }}>
      <span className="switch-name">{label}</span>{" "}<span className="switch-state">{on ? "On" : "Off"}</span>
      <span className="switch-track" aria-hidden="true" />
    </button>
  );
}
