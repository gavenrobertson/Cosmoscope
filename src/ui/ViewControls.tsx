import { turn, zoom } from "../scene/viewSteps";
import { useStore } from "../state/store";

/**
 * Turn, tilt and zoom with single taps, for anyone who can't drag or pinch, and for voice and switch
 * control (docs/plans/scene-controls.md). One tap is one step, the same step as a key on the 3D view.
 * Siblings of the scene, not in it, so a tap here never also picks a body under the button.
 */
const BUTTONS = [
  { name: "Turn left", glyph: "←", step: () => turn(1, 0) },
  { name: "Turn right", glyph: "→", step: () => turn(-1, 0) },
  { name: "Tilt up", glyph: "↑", step: () => turn(0, 1) },
  { name: "Tilt down", glyph: "↓", step: () => turn(0, -1) },
  { name: "Zoom in", glyph: "+", step: () => zoom(1), zoom: true },
  { name: "Zoom out", glyph: "−", step: () => zoom(-1), zoom: true },
];

export function ViewControls({ off = false }: { /** There's nothing to turn: they keep their place, unseen. */ off?: boolean }) {
  // Every sheet covers the buttons (the side sheet from 768 px up, the full one on phones): out of the tab order then.
  const covered = useStore((s) => s.sheet !== null);
  return (
    <div className="view-controls reveal" style={{ ["--i" as string]: 3, visibility: off ? "hidden" : undefined }} role="group" aria-label="View" inert={covered} data-obstacle>
      {BUTTONS.map((b) => (
        <button key={b.name} type="button" aria-label={b.name} onClick={b.step}>
          <span aria-hidden="true" className={b.zoom ? "is-zoom" : undefined}>{b.glyph}</span>
        </button>
      ))}
    </div>
  );
}
