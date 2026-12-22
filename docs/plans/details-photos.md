# Plan: photos and a daily table in Details

## Goal
Supporting action 3 in the brief: "look up any body: what it is, how far away it is right now, and NASA photos of it." It also removes the last dashed boxes from the panel every visitor sees.

## Approach

### 1. Photos
- **A picked list, not a search.** Checked 2026-12-22: the library's search can't be trusted here. "planet Jupiter" returns a 1973 launch vehicle first, "planet Venus" a 1967 one, and "planet Sun" mostly exoplanet art. So the site keeps a fixed list of NASA image IDs, six per body, picked once by looking at each picture. Titles, dates and credits still come from NASA for each ID. Nothing for the owner to maintain.
- **Only real photographs.** No artist's concepts. Processed or false-color images only if the caption says so. Third-party images inside the library (some are CC BY) are left out.
- **Rail, 768 px and up:** three square thumbnails in one row where the box is now, same height. Each opens the Details sheet at that photo. Windows under 800 px tall hide them, as today.
- **Details sheet:** six photos in two columns. Under each, the title in body text and the date and credit in mono, from NASA. Tapping one opens its page on images.nasa.gov.
- **How it loads:** the Worker's `/api/images` route fetches the picked IDs and caches them for a day. Thumbnails load lazily, with their space reserved so nothing jumps.
- **If it fails:** the rail row disappears, and the sheet says "Photos didn't load." with a Try again button.
- Square corners, `--line` hairline, no hover zoom. No new tokens.

### 2. Daily table
- One row per day, seven days either side of the day on the clock: date, distance, light time. Computed in the browser, with no network.
- Mono, ruled lines like the readouts. Today's row is amber (DESIGN.md's amber-means-now rule).
- Tapping a row moves the clock to that day.

## Files touched
- `src/data/photos.ts` (new): the IDs per body
- `worker/index.ts`: `/api/images`
- `src/ui/Photos.tsx`, `src/ui/DayTable.tsx` (new)
- `src/ui/BodyRail.tsx`, `src/views/LiveSky.tsx`, `src/views/live.css`
- `docs/DESIGN.md`, `docs/copy.md`

## Risks / open questions
- **The preview only serves static files,** so `/api/images` needs the preview's Worker updated too. The library allows direct browser requests, so the page can call NASA itself if the Worker isn't there.
- Uranus and Neptune have only been visited once (Voyager 2), so their six photos will be older and softer.
- Thumbnails are about 20 KB each: around 60 KB for the rail row.

## Done when
- [ ] Every picked photo looked at, with its credit and date checked against NASA's page
- [ ] Screenshots at 375 / 768 / 1440 of the rail and the sheet for each body, flaws fixed
- [ ] The failed state seen by blocking the request
- [ ] The table's values match the readouts for the same time; a row tap moves the clock
- [ ] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [ ] Fresh code and render review

## Status
Approved and built 2026-12-22. Changed from the plan:
- **No Worker route.** The library answers one ID at a time, but every picture's address follows from its ID, and the text never changes. So `src/data/photos.ts` holds NASA's titles and credits, and the browser loads the pictures from NASA. No preview server change was needed.
- **Pictures open in a new tab,** so the clock and the view aren't lost.
- **Pale Blue Dot left out:** DESIGN.md keeps it for a duotone, and at this size Earth can't be seen in it.
- **Earth from Saturn left out** for the same reason: a two-pixel dot. An Apollo 11 picture took its place.
- The two later Venus radar pictures say 1990–92, the years Magellan mapped with radar, because NASA gives no date for them.

Found while picking: the library's date is when a picture was posted, not taken (a 1989 Neptune photo says 1998), so each caption's year comes from NASA's description, checked by hand.
