import { hms } from "../lib/format";
import { setState } from "../state/store";
import { useSecondTick } from "./useNow";

export function Masthead({ source }: { source: string }) {
  useSecondTick();
  return (
    <header className="masthead" data-backing>
      <a className="brand" href="/" data-obstacle>Cosmoscope</a>
      <p className="source label-mono" data-obstacle>
        <span className="live-dot" aria-hidden="true" />
        <span><span className="source-verb">Computed </span>{hms(new Date())} UTC</span>
        <span className="source-name"> · {source}</span>
        <button type="button" className="about-btn" onClick={() => setState({ sheet: "about" })}>About</button>
      </p>
    </header>
  );
}
