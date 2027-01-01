import { Fragment, useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { PHOTOS, photoPage, photoSrc } from "../data/photos";
import type { BodyId } from "../lib/astro";
import { setState, useStore } from "../state/store";

/**
 * Counts the pictures that failed: true once every one has, or, where they load as they're scrolled to, the first four
 * with none loaded. One that fails alone leaves its empty frame, not the browser's icon.
 */
function useAllFailed(count: number, lazy = false): [boolean, { onError: (e: SyntheticEvent<HTMLImageElement>) => void; onLoad: () => void }, () => void] {
  const [failed, setFailed] = useState(0), [loaded, setLoaded] = useState(false);
  return [!loaded && failed >= (lazy ? Math.min(4, count) : count),
    { onError: (e) => { e.currentTarget.style.visibility = "hidden"; setFailed((n) => n + 1); }, onLoad: () => setLoaded(true) }, () => setFailed(0)];
}

/** A picture as the browser asks for it: `wide` is the same one, larger, for where it's shown larger. */
interface Pic { src: string; wide?: string }
export interface Thumb extends Pic { key: string; /** Where it is among the photos in Details. */ index: number; title: string }
export interface GridPhoto extends Pic {
  /** NASA's small copy, for a large one that's gray: its color is laid over it. */
  color?: string;
  key: string; href: string; title: string;
  /** What only screen readers need to tell it from the next one. */
  more?: string;
  /** In mono under the title: when, and any note. */
  lines: string[];
  credit: string;
}
/** NASA's rover photos come 320 and 800 px wide, and are cropped to a square a third narrower than they are. */
const sizes = ({ src, wide }: Pic, px: number) => (wide ? { srcSet: `${src} 320w, ${wide} 800w`, sizes: `${px}px` } : {});

/**
 * Draws a raw photo with the color of NASA's small copy. Half size, as each 2 by 2 of a raw photo is one red, one blue
 * and two green dots of the sensor, which would show as a grid. The copy has a pixel for each 8 by 8, from the top left,
 * and leaves out what's over at the right and the bottom: its last column and row stand in there.
 */
function develop(canvas: HTMLCanvasElement, photo: HTMLImageElement, copy: HTMLImageElement) {
  const W = photo.naturalWidth >> 1, H = photo.naturalHeight >> 1, w = Math.ceil(W / 4), h = Math.ceil(H / 4), cw = copy.naturalWidth, ch = copy.naturalHeight;
  if (cw > w || ch > h || cw < w * 0.8 || ch < h * 0.8) return; // not a copy of that kind: the photo stays gray
  const color = document.createElement("canvas"), a = color.getContext("2d"), c = canvas.getContext("2d");
  if (!a || !c) return;
  color.width = w; color.height = h;
  a.imageSmoothingEnabled = false; // or the last row would fade out as it's stretched
  a.drawImage(copy, 0, 0);
  if (w > cw) a.drawImage(copy, cw - 1, 0, 1, ch, cw, 0, w - cw, ch);
  if (h > ch) a.drawImage(color, 0, ch - 1, w, 1, 0, ch, w, h - ch);
  canvas.width = W; canvas.height = H;
  c.drawImage(photo, 0, 0, W, H);
  c.globalCompositeOperation = "color";
  c.drawImage(color, 0, 0, w * 4, h * 4);
}

/** A row of thumbnails for the rail. Each opens Details at that photo. If none load, `failed` stands in. */
export function Thumbs({ photos, failed = null }: { photos: Thumb[]; failed?: ReactNode }) {
  const [none, watch] = useAllFailed(photos.length);
  if (none) return failed;
  return (
    <ul className="photo-row" aria-label="Photos">
      {photos.map((p) => (
        <li key={p.key}>
          <button type="button" className="photo-frame" aria-label={`Photo: ${p.title}`} onClick={() => setState({ sheet: "details", photo: p.index })}>
            {/* Lazy, so a window that hides the row never asks for them. */}
            <img src={p.src} {...sizes(p, 120)} alt="" width={88} height={88} loading="lazy" decoding="async" fetchPriority="low" referrerPolicy="no-referrer" {...watch} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The rail's three (768 px and up, live.css). Key it by body. */
export const PhotoRow = ({ id }: { id: BodyId }) => <Thumbs photos={PHOTOS[id].slice(0, 3).map((p, index) => ({ key: p.id, index, title: p.title, src: photoSrc(p) }))} />;

/** Said in the photos' place, with the way to ask again. */
export function PhotosFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="photos-failed" role="status">
      <p className="sheet-text">Photos didn&rsquo;t load.</p>
      <button type="button" className="rail-action" onClick={onRetry}>Try again</button>
    </div>
  );
}

/** Photos in the Details sheet, each with its title, when it was taken and its credit, linking to NASA's page. Key it by what they're of. */
export function PhotoGrid({ heading, photos, lazy = false, children }: { heading: string; photos: GridPhoto[]; lazy?: boolean; children?: ReactNode }) {
  const start = useStore((s) => s.photo);
  const [failed, watch, reset] = useAllFailed(photos.length, lazy);
  const title = useRef<HTMLHeadingElement>(null);
  // The focused photo went with the grid.
  useEffect(() => { if (failed && document.activeElement === document.body) title.current?.focus(); }, [failed]);
  return (
    <section className="sheet-section" aria-labelledby="photos-title">
      <h3 className="label-mono" id="photos-title" ref={title} tabIndex={-1}>{heading}</h3>
      {children}
      {/* The button goes with the message, so focus moves to the heading rather than being lost. */}
      {failed && photos.length > 0 ? <PhotosFailed onRetry={() => { reset(); title.current?.focus(); }} /> : photos.length > 0 && (
        <ul className="photo-grid">
          {photos.map((p, i) => (
            <li key={p.key}>
              <a href={p.href} target="_blank" rel="noreferrer" data-start={i === start || undefined}>
                <span className="photo-frame">
                  <img src={p.src} {...sizes(p, 220)} alt="" width={148} height={148} loading={lazy ? "lazy" : undefined} decoding="async" referrerPolicy="no-referrer" {...watch}
                    onLoad={(e) => {
                      watch.onLoad();
                      const photo = e.currentTarget, canvas = photo.nextElementSibling;
                      if (!p.color || !(canvas instanceof HTMLCanvasElement)) return;
                      const copy = new Image();
                      copy.referrerPolicy = "no-referrer";
                      copy.onload = () => develop(canvas, photo, copy);
                      copy.src = p.color;
                    }} />
                  {p.color && <canvas className="photo-developed" width={0} height={0} />}
                </span>
                <span className="photo-title">{p.title}</span>
                <span className="visually-hidden">{p.more} (opens in a new tab)</span>
              </a>
              {p.lines.map((l) => <p className="photo-credit label-mono" key={l}>{l}</p>)}
              {/* A credit is one long word: it may break after each slash. */}
              <p className="photo-credit label-mono">{p.credit.split("/").map((s, k) => <Fragment key={k}>{k > 0 && <>/<wbr /></>}{s}</Fragment>)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Six of a body. Key it by body. */
export const BodyPhotos = ({ id }: { id: BodyId }) => (
  <PhotoGrid heading="Photos" photos={PHOTOS[id].map((p) => ({ key: p.id, href: photoPage(p), src: photoSrc(p), title: p.title, lines: p.note ? [p.taken, p.note] : [p.taken], credit: p.credit }))} />
);
