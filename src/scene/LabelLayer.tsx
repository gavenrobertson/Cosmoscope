import { BODIES, CRAFT_IDS } from "../lib/astro";
import { registry } from "./registry";

/** DOM layer for the labels, the spacecraft markers and the selection bracket; LabelUpdater positions them. */
export function LabelLayer() {
  return (
    <div className="labels" aria-hidden="true">
      {/* The markers first, so a label's panel covers one rather than the reverse. */}
      {CRAFT_IDS.map((id) => <i key={id} className="craft-marker" ref={(el) => { registry.crafts[id].marker = el; }} />)}
      {[...BODIES.map((b) => b.id), ...CRAFT_IDS].map((id) => (
        <div key={id} className="label" data-backing ref={(el) => { if (el) registry.labels[id] = el; }}>
          <span className="label-name">{id}</span>
          <span className="label-val" />
        </div>
      ))}
      <div className="mark" ref={(el) => { registry.mark = el; }}>
        <i className="tl" /><i className="tr" /><i className="bl" /><i className="br" />
      </div>
    </div>
  );
}
