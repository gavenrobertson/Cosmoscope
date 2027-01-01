import { useEffect, useRef, type ReactNode } from "react";
import { timeText } from "../lib/format";
import { setState } from "../state/store";
import { PhotoGrid, PhotosFailed, Thumbs } from "../ui/Photos";
import { Sheet } from "../ui/Sheet";
import type { Stop } from "./ground";
import { retryPhotos, subscribe, takenAt, usePhotos, type RoverPhoto } from "./photos";
import { useRover } from "./rovers";
import { goToSol } from "./time";

/** In the rail, a button that goes with what it did hands the focus on to Details. */
const toDetails = () => document.querySelector<HTMLElement>(".rail .details-btn")?.focus();

/** Perseverance's come in two sizes; Curiosity's have a small copy for the rail, too small for Details. */
const small = (p: RoverPhoto) => (p.small ? { src: p.small } : { src: `${p.src}_320.jpg`, wide: `${p.src}_800.jpg` });
const large = (p: RoverPhoto) => (p.small ? { src: p.src, color: p.raw && p.small } : small(p));
/** The rover's time of day when it was taken, in the visitor's style: "3:41 PM". Nothing for one put together later. */
const taken = (p: RoverPhoto) => { if (!p.at) return []; const [h, m] = p.at.split(":").map(Number); return [timeText([h, m, 0], false)]; };

function useHeading() {
  const { of, found } = usePhotos();
  return of === "now" ? `Newest photos${found ? ` · sol ${found.sol}` : ""}` : `Photos · sol ${of}`;
}
/** No photos from this sol, and the closest one that has some. */
function None({ nearest, onGo }: { nearest: number | null; onGo?: () => void }) {
  return (
    <div className="photos-failed" role="status">
      <p className="sheet-text">No photos from this sol.</p>
      {nearest !== null && <button type="button" className="rail-action" onClick={() => { onGo?.(); goToSol(nearest); }}>Go to sol {nearest}</button>}
    </div>
  );
}

/** In the rail (768 px and up, in windows tall enough): three from the sol on the clock. As tall whatever there is to show. */
export function RoverPhotos() {
  const { of, found, failed } = usePhotos(), heading = useHeading();
  // New photos can take the place of the one with the focus.
  useEffect(() => subscribe(() => { if (document.activeElement?.closest(".rover-photos")) toDetails(); }), []);
  let body: ReactNode;
  const retry = <PhotosFailed onRetry={() => { toDetails(); retryPhotos(); }} />;
  if (failed) body = retry;
  else if (!found) body = <div className="photo-row" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className="photo-frame" />)}</div>;
  else if (!found.photos.length) body = <None nearest={found.nearest} onGo={toDetails} />;
  else body = <Thumbs key={`${of} ${found.photos[0].id}`} failed={retry} photos={found.lead.map((index) => {
    const p = found.photos[index];
    return { key: p.id, index, title: [p.camera, ...taken(p)].join(", "), ...small(p) };
  })} />;
  return (
    <div className="rover-photos">
      <p className="label-mono rover-reported">{heading}</p>
      <div className="rover-photos-row">{body}</div>
    </div>
  );
}

const NOTE = { before: "Before it drove", during: "On the way", unmapped: null };

/** The Details sheet: up to 24 photos of the sol on the clock, and where NASA has the rest. */
export function RoverDetails({ stops }: { stops: Stop[] | null }) {
  const { of, found, failed } = usePhotos(), heading = useHeading(), { id, name, photo, album } = useRover();
  const places = found && stops ? found.photos.map((p) => takenAt(p, found.sol, stops)) : [];
  const box = useRef<HTMLDivElement>(null);
  // A button that went with what it did leaves the focus nowhere: the heading takes it.
  useEffect(() => { if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>("#photos-title")?.focus(); }, [found, failed]);
  return (
    <Sheet title={name} kicker="Details">
      <div className="rover-details" ref={box}>
        <PhotoGrid key={`${of} ${found?.photos[0]?.id}`} heading={heading} lazy photos={(found?.photos ?? []).map((p, i) => {
          const note = places[i] && NOTE[places[i]];
          return { key: p.id, href: photo(p.id), ...large(p), title: p.camera, more: taken(p).map((t) => `, ${t}`).join(""), lines: [`Sol ${found!.sol}`, ...taken(p), ...(p.raw ? ["Color added"] : []), ...(note ? [note] : [])], credit: p.credit };
        })}>
          {failed ? <PhotosFailed onRetry={retryPhotos} /> : !found ? <p className="sheet-text" role="status">Loading the photos</p> : !found.photos.length ? <None nearest={found.nearest} onGo={() => setState({ photo: null })} /> : (
            <p className="sheet-text">Picked from the raw photos {name} sent that sol{id === "curiosity" && ", color first"}. {id === "curiosity"
              ? found.photos.some((p) => p.raw) && "Many from Mastcam, its color camera, come in gray with a small copy in color. That color is laid over them here."
              : "Raw means the colors are the camera\u2019s own: Mars isn\u2019t as green as some of them."}{places.includes("unmapped") && " It had driven on since its last reported place, so where these were taken isn\u2019t on the map yet."}</p>
          )}
        </PhotoGrid>
      </div>
      {found && found.photos.length > 0 && <p className="sheet-text"><a href={album(found.sol)} target="_blank" rel="noreferrer">All raw photos from sol {found.sol}<span className="visually-hidden"> (opens in a new tab)</span></a></p>}
    </Sheet>
  );
}
