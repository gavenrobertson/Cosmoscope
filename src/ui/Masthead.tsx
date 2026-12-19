import { hms } from "../lib/format";
import { setState, useStore } from "../state/store";
import { setSound } from "../audio/engine";
import { useSecondTick } from "./useNow";

export function Masthead({ source }: { source: string }) {
  useSecondTick();
  const sound = useStore((s) => s.sound);
  const isNow = useStore((s) => s.offsetMs === 0); // the dot is amber only while the scene shows now
  return (
    <header className="masthead" data-backing data-obstacle>
      <a className="brand" href="/">Cosmoscope</a>
      <p className="source label-mono">
        <span className={`live-dot${isNow ? " is-now" : ""}`} aria-hidden="true" />
        <span><span className="source-verb">Computed </span>{hms(new Date())} UTC</span>
        <span className="source-name"> · {source}</span>
        {/* Off until asked: the visitor turns sound on (docs/plans/arrival-and-life.md). */}
        <button type="button" className="sound-btn" aria-pressed={sound} onClick={() => setSound(!sound)}>
          Sound<span className="sound-state"> {sound ? "on" : "off"}</span>
        </button>
        <button type="button" className="about-btn" onClick={() => setState({ sheet: "about" })}>About</button>
      </p>
    </header>
  );
}
