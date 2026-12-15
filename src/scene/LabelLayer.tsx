import { BODIES } from "../lib/astro";
import { registry } from "./registry";

/** DOM layer for planet labels and the selection bracket; LabelUpdater positions them. */
export function LabelLayer() {
  return (
    <div className="labels" aria-hidden="true">
      {BODIES.map((b) => (
        <div key={b.id} className="label" data-backing ref={(el) => { if (el) registry.labels[b.id] = el; }}>
          <span className="label-name">{b.id}</span>
          <span className="label-val" />
        </div>
      ))}
      <div className="mark" ref={(el) => { registry.mark = el; }}>
        <i className="tl" /><i className="tr" /><i className="bl" /><i className="br" />
      </div>
    </div>
  );
}
