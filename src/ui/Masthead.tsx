import { hms } from "../lib/format";
import { setState, useStore } from "../state/store";
import { setSound } from "../audio/engine";
import { Mark } from "./Mark";
import { useSecondTick } from "./useNow";

/** Without a source (a view whose data isn't wired yet) there's no live dot and no "Computed" claim, only the UTC time. */
export function Masthead({ source }: { source?: string }) {
  useSecondTick();
  const sound = useStore((s) => s.sound);
  const isNow = useStore((s) => s.offsetMs === 0); // the dot is amber only while the scene shows now
  return (
    <header className={`masthead${source ? " reveal" : ""}`} data-backing data-obstacle>
      <a className="brand" href="/"><Mark /><span className="brand-name">Cosmoscope</span></a>
      <p className="source label-mono">
        {source && <span className={`live-dot${isNow ? " is-now" : ""}`} aria-hidden="true" />}
        <span className="source-time">{source && <span className="source-verb">Computed </span>}{hms(new Date())} UTC</span>
        {source && <span className="source-name"> · {source}</span>}
        {/* Off until asked: the visitor turns sound on (docs/plans/arrival-and-life.md). Its name is its words,
            "Sound off" or "Sound on" ("Sound" on phones), so a speech user can say what they see (WCAG 2.5.3). */}
        <button type="button" className="sound-btn" aria-pressed={sound} onClick={() => setSound(!sound)}>
          Sound<span className="sound-state"> {sound ? "on" : "off"}</span>
        </button>
        <button type="button" className="about-btn" onClick={() => setState({ sheet: "about" })}>About</button>
      </p>
    </header>
  );
}
