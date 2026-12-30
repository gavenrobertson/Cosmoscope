# Plan: Mars surface

Status: approved 2026-12-29. All four steps built.

## Goal
Going to Mars is the brief's first supporting action, and today `GO TO SURFACE` ends in empty boxes. The page should do for one rover what the sky does for the planets: **Perseverance is where it is right now.** Land beside it, see the ground it's on, the whole way it came, what time it is there, and the photos it just sent.

## What the visitor gets
1. **The real ground in 3D.** Jezero's floor, the river delta and the rim, with Perseverance's whole route drawn on it: 28 miles from the landing to where it stands. Turn, tilt and zoom with the sky's own controls and View buttons. Tapping the route goes to that day.
2. **The time there.** The big clock shows the time of day at the rover, amber at now, with the sol (its Mars day number) above and the visitor's own time and UTC small below.
3. **The Now Ruler in sols.** One tick a sol, from the landing (sol 0) to today, taller ticks on sols it drove. Drag it and the rover goes back along its route, at the same time of day. `NOW` returns.
4. **The photos.** The rail shows three from the sol on the clock; Details shows up to 24, each with its camera, sol, local time and credit, and a link to NASA's full-size original. Each belongs to a stop, so its place shows on the route.

The rail, top to bottom, as in the sky: `← SOLAR SYSTEM` ending in `MI · KM`; `PERSEVERANCE`; three readouts (`DRIVEN`, `CLIMBED` since landing, `LIGHT TIME` to Earth); the photos; `DETAILS`.

## Checked on 29 Dec 2026
| Need | Source | Result |
|---|---|---|
| Photos | NASA raw-image feed, no key | 586,331 full-size. Newest: sol 2082, taken that same day |
| Route and position | NASA's rover-map files, no key | 712 stops and the path between them, up to sol 2072 |
| Photo to place | the photo's site and drive numbers | 19 of 19 stops sampled across the mission match the route |
| Heights | USGS, Mars Context Camera, 20 m, CC0 | Covers all 712 stops; agrees with NASA's own heights to about 1 m, 7 m at worst for 95 % |
| Ground picture | the same set, 6 m, black and white | Same area. CC0. As built: 0.7 MB of heights and 0.85 MB of picture; 0.24 and 0.42 MB on a phone |
| Mars time | worked out in the browser | Within 3 seconds of the times stamped on 181 of 182 photos, from sol 100 to 2082 (one SkyCam frame is 10 off), on the mission's own clock longitude, 77.43° E |

A throwaway 3D sketch from these files reads as a real place from about a mile up. Close to the ground the picture goes soft, so there's a zoom limit, as at the planets.

## Approach
- **Terrain:** a build script (`scripts/build-mars.py`) crops the heights and picture to 14 × 11 miles round the route and writes them to `public/mars/`, in two sizes. True scale, heights not exaggerated. The picture is black and white, so it's tinted with Mars's own color; About says so.
- **Light:** the Sun stands where it does at the rover on the time shown, so the ground has morning, noon and dusk. At night it dims but stays readable. The picture's own afternoon shading is worked out from the heights and divided out; what's left, About says.
- **The rover** is a marker with the logo's ticks, like the spacecraft: at true size it would be far under a pixel. `LAST REPORTED SOL 2072` when the position is older than the photos. Never a guessed position.
- **Data:** the Worker gets two routes, `/api/mars/route` and `/api/mars/sol/<n>`, which trim and cache NASA's files (today's sol for 10 minutes, past sols for a week). Photos load straight from NASA, as in the sky. If NASA is down, the ground, the route saved at the last publish and the clock still work, and the photos say so with Try again.
- **Choosing photos:** the feed is raw, so it includes black frames, blank sky, dots of the Sun and test strips. Small crops and files too light for their size are left out; on a sample of 56 photos that removed 25: every blank or Sun frame, and 8 faint views of a hazy horizon. As built, the Worker also reads the small picture's bytes for the repeats a missing or burnt-out part leaves, and drops frames taken at night, before the mast was up, or of what's already there; on 22 sols from 0 to 2083 no blank, dark or half-black frame was left. It takes the left camera of each pair, up to 24 a sol. Color comes before black and white. `ALL RAW PHOTOS` links to NASA's page for that sol. A sol with no photos says so and offers the nearest one that has some.
- **Arrival:** from `GO TO SURFACE`, start high over the crater and come down beside the rover over `--dur-flight`; a cut under reduced motion. The terrain loads only on this page, so the sky doesn't get slower.
- **Phones:** same order as the sky's phone layout. `GO TO SURFACE` moves below the planet list there, so picking Mars no longer pushes the list down.
- Tokens, type, motion, sheets, focus and labels are DESIGN.md's own. No new colors except the ground's tint, which goes in DESIGN.md as a scene token.

## Steps, each shown before the next
1. **Ground, rover and route**, with the camera and View buttons. The empty boxes go here.
2. **Clock and sol ruler**, with the rover moving along its route and the light following.
3. **Photos**: Worker routes, rail, Details.
4. **Arrival, states and copy**, all sizes, then a fresh review, fixes and the preview.

## Files touched
- `scripts/build-mars.py`, `scripts/build-route.mjs`, `public/mars/`, `worker/` (`index.ts`, `photos.ts`, `route.ts`)
- `src/views/MarsSurface.tsx`, `src/views/mars.css`, new `src/mars/` (terrain, route, camera) and `src/lib/mars.ts` (sol and time)
- `src/ui/NowRuler.tsx` and `Clock.tsx` where they can be shared; `BodyRail.tsx` for the phone order
- `docs/DESIGN.md` (Mars surface), `docs/copy.md`, `docs/brief.md` (data sources)

## Risks / open questions
- **NASA's rover-map files aren't a documented service.** They could move. The last good copy ships with the site.
- **They refuse the ready-made panoramas** (403), so there's no stand-in-the-rover's-place view in this plan.
- **Phones:** the terrain is the heaviest new thing. It must hold up on a mid-range phone, and this can't be measured here; it needs a try on a real one after step 1.
- **The preview's Worker** is published separately from the site's files, so the two new routes went into it as well; there the route and photos of twelve sols answered in 0.4 to 3.3 seconds the first time, 0.2 after.
- **Photo choice** was looked at on 22 sols across the mission. NASA's feed is slow at times (a few seconds) and out for a moment now and then: the Worker asks twice and keeps what it gets.
- **Left out:** Curiosity, the orbiters (also in the brief), the helicopter's flights, a 3D rover, wind recordings. Curiosity's position file works too, so it's the natural next one.

## Done when
- [x] Sol, time, position and distance checked against NASA's own files for three sols, one of them the latest: places within 10 cm, distances the same. Sunrise and sunset within 35 seconds of NASA's on seven sols; 28.10 miles on 11 Oct 2026, as NASA reported
- [x] Every photo shown carries its camera, sol, time and credit
- [x] NASA down, no photos, slow network and reduced motion each looked at
- [x] Screenshots at 375 / 768 / 1440, and a phone on its side, reviewed, flaws fixed
- [x] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [x] Real copy in, no placeholder left at `/mars`

**Known and left:** `GO TO SOL` can lead to a sol whose frames all turn out blank (221 offers 219); a mid-range phone, Safari, Firefox and a screen reader are still to be tried.
