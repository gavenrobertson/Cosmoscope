import { Fragment, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { PHOTOS, photoPage, photoSrc } from "../data/photos";
import type { BodyId } from "../lib/astro";
import { setState, useStore } from "../state/store";

/** Counts the pictures that failed: true once every one has. One that fails alone leaves its empty frame, not the browser's icon. */
function useAllFailed(count: number): [boolean, (e: SyntheticEvent<HTMLImageElement>) => void, () => void] {
  const [failed, setFailed] = useState(0);
  return [failed >= count, (e) => { e.currentTarget.style.visibility = "hidden"; setFailed((n) => n + 1); }, () => setFailed(0)];
}

/** The rail's three thumbnails (768 px and up, live.css). Each opens Details at that photo. Key it by body. */
export function PhotoRow({ id }: { id: BodyId }) {
  const photos = PHOTOS[id].slice(0, 3);
  const [failed, onError] = useAllFailed(photos.length);
  if (failed) return null;
  return (
    <ul className="photo-row" aria-label="Photos">
      {photos.map((p, i) => (
        <li key={p.id}>
          <button type="button" className="photo-frame" aria-label={`Photo: ${p.title}`} onClick={() => setState({ sheet: "details", photo: i })}>
            {/* Lazy, so a window that hides the row never asks for them. */}
            <img src={photoSrc(p)} alt="" width={88} height={88} loading="lazy" decoding="async" fetchPriority="low" referrerPolicy="no-referrer" onError={onError} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Six photos in the Details sheet, each with NASA's title and credit, linking to its page. Key it by body. */
export function PhotoGrid({ id }: { id: BodyId }) {
  const photos = PHOTOS[id];
  const start = useStore((s) => s.photo);
  const [failed, onError, reset] = useAllFailed(photos.length);
  const heading = useRef<HTMLHeadingElement>(null);
  // The focused photo went with the grid.
  useEffect(() => { if (failed && document.activeElement === document.body) heading.current?.focus(); }, [failed]);
  return (
    <section className="sheet-section" aria-labelledby="photos-title">
      <h3 className="label-mono" id="photos-title" ref={heading} tabIndex={-1}>Photos</h3>
      {failed ? (
        <div className="photos-failed" role="status">
          <p className="sheet-text">Photos didn&rsquo;t load.</p>
          {/* The button goes with the message, so focus moves to the heading rather than being lost. */}
          <button type="button" className="rail-action" onClick={() => { reset(); heading.current?.focus(); }}>Try again</button>
        </div>
      ) : (
        <ul className="photo-grid">
          {photos.map((p, i) => (
            <li key={p.id}>
              <a href={photoPage(p)} target="_blank" rel="noreferrer" data-start={i === start || undefined}>
                <span className="photo-frame"><img src={photoSrc(p)} alt="" width={148} height={148} decoding="async" referrerPolicy="no-referrer" onError={onError} /></span>
                <span className="photo-title">{p.title}</span>
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
              <p className="photo-credit label-mono">{p.taken}</p>
              {p.note && <p className="photo-credit label-mono">{p.note}</p>}
              {/* A credit is one long word: it may break after each slash. */}
              <p className="photo-credit label-mono">{p.credit.split("/").map((s, k) => <Fragment key={k}>{k > 0 && <>/<wbr /></>}{s}</Fragment>)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
