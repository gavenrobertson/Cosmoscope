# Plan: Curiosity

Status: approved 2026-12-30. Built, reviewed twice and on the preview, 2027-01-01.

## Goal
The Mars view does for one rover what the sky does for the planets. This adds the other one that's driving: **Curiosity is where it is right now too**, partway up a mountain, 14 years in. Same page, same controls, a different place: a second reason to stay on Mars, and the longest rover trip there is to scrub through.

## What the visitor gets
1. **Gale crater's ground in 3D**: the flat floor where it landed, the dark dunes it had to get round, and the canyons and slopes of Mount Sharp it's climbing. The view covers 12 × 15 miles, with 1.8 miles of height in it (Jezero has 0.6), at true scale.
2. **The whole route**: 23.97 miles and 3,501 ft up since August 2012, on 1,393 sols it drove. Tapping it goes to that day.
3. **Its own clock and ruler**: Curiosity's sol (5119 today) and time of day. It's four hours ahead of Perseverance, so one is often in daylight when the other isn't.
4. **Its photos**, in the rail and in Details, as for Perseverance.

## Getting there
- In the Mars rail, next to `DETAILS`: `CURIOSITY →`, and there `PERSEVERANCE →`. Same button as `GO TO SURFACE →`.
- Addresses: `/mars` stays Perseverance; Curiosity is `/mars/curiosity`, so it can be shared. Back works.
- `GO TO SURFACE` in the sky still goes to Perseverance. `← SOLAR SYSTEM` works from both.
- **The moment carries over, the sol doesn't**: from Perseverance on 18 Jun 2024 you get Curiosity on 18 Jun 2024. Before Perseverance landed (Feb 2021) there's nothing to show there, so going back to it stops at its landing.
- The view comes down over the whole route again, as each arrival does. It doesn't fly between the two: they're 2,300 miles apart, and there's no ground for the way between.

## Checked on 30 Dec 2026
| Need | Source | Result |
|---|---|---|
| Route and position | NASA's rover-map files, no key | 1,400 stops to sol 5109. Drives carry no sol, but 1,329 of 1,331 end at a stop, which gives it; the two others are 38 m together |
| Distance | the same | `dist_km`, NASA's 23.97 miles. The drawn line adds up to the same within 25 m. Six stops say 0 and one is mistyped (39.37 km for 29.37, sol 3708): skipped |
| Climb | the same | Passes 1,000 m on sol 4996: 26 Aug 2026, the day NASA announced it |
| Heights | USGS Gale mosaic, 1 m | No gaps in our window. Agrees with the rover's own heights to 2 m in the middle, 13 m at worst |
| Ground picture | USGS Gale mosaic, 25 cm, black and white | 0.3 % empty, away from the middle. Sharper than Jezero's, from the same agency |
| Time | worked out in the browser | Within 1.4 s of the times NASA stamps on photos, sols 1000 to 5118, on the mission's own clock longitude, 137.41° E |
| Photos | NASA's raw-image service, no key | Answers in 0.3 s a page. Looked at ten sols from 2 to 5117 |

The two maps are 7.6 and 50 GB, too big to download, but they can be read a row at a time. A rough ground took under a minute that way.

## What's different from Perseverance
- **Black and white, more often.** Curiosity's color camera sends many frames as raw sensor data, which look gray, and the finished color ones come later or never. Its newest photos are often all gray (today's are). We show color first where there is some and say so in Details. (Changed after step 2: NASA sends a small copy in color with each gray one, and Details lays that color over it, marked `COLOR ADDED`.)
- **Which photos to leave out.** The feed has cloud movies, blank sky and frames of its own deck. The present rules are for Perseverance's file names and sizes; Curiosity needs its own.
- **No small copies of the color camera's photos.** Navigation photos have a 50 KB copy; the color camera's are 85 to 380 KB each, or a very small one. The rail uses the very small ones; Details loads full ones as they scroll into view.
- **Where a photo was taken.** The color camera's photos don't say which stop, only the sol. The line about photos taken before that sol's drive only shows when NASA gives the stop.

## Approach
- **One view, two rovers.** A small table holds what differs: name, address, landing time, clock longitude, files, feed, camera names, links and About text. Everything in `src/mars/` takes the rover from it. Perseverance must look and work exactly as now.
- **Ground:** `scripts/build-mars.py` gets Gale: heights every 20 m (40 on phones), averaged from the 1 m map; picture at 6 m (11 on phones), light divided out as before. About 1.1 MB of heights and picture on a phone and 3 MB on a computer (Jezero's is 1.5: Gale's picture is sharper), loaded only when you go there.
- **Server:** `/api/mars/curiosity/route` and `/api/mars/curiosity/sol/<n>`. Perseverance's addresses stay. Both rovers' last good routes ship with the site.
- **Ruler:** 5,119 sols fit the present one, which shows about 220 at a time.
- **Look:** DESIGN.md's own tokens, type and motion. No new color; the dark dunes come from the picture.

## Steps, each shown before the next
1. **Ground, route, clock and ruler** at `/mars/curiosity`, the button between the rovers, and Perseverance unchanged.
2. **Photos**: choosing, rail, Details.
3. **States and copy, all sizes**, then a fresh review, fixes and the preview.

## Files touched
- `scripts/build-mars.py`, `scripts/build-route.mjs`, `public/mars/` (a folder for each rover)
- `worker/index.ts`, `route.ts`, `photos.ts`
- `src/mars/` and `src/lib/mars.ts` (the rover comes from a table, new `src/mars/rovers.ts`), `src/views/MarsSurface.tsx`, `src/state/router.ts`, `src/App.tsx`
- `docs/copy.md`, `docs/DESIGN.md`, `docs/brief.md` (data sources)

## Risks / open questions
- **Photo choice was the largest unknown.** Solved: the Worker reads NASA's very small copies (1 to 6 KB each, 32 at most a sol), about 10 ms of computing here. **On Cloudflare it takes more:** across 93 answers on the preview (both rovers, photos and routes), half took over 31 ms and the longest about 109. None failed, but the free plan's limit is 10 ms, and Cloudflare stops a Worker that is over it consistently. Before the real launch: the paid plan ($5 a month), or choose the photos ahead of time.
- **The very small copies are in color**, also where the large photo is gray. Each of their pixels is 8 by 8 of the large photo's, from the top left, so the color can be laid over it exactly. Done that way, as the user chose.
- **Some sols have few photos worth showing**: sol 1 only blurred ones through dust covers, sol 5118 only films of clouds. The page offers the nearest sol that has some.
- **The steep ground** may show the route passing behind ridges more than at Jezero, and the start of the way down has to clear Mount Sharp.
- **The photo service isn't documented**, like the rover-map files. If it's down, the page says so with Try again, as now.
- **The terms of use** of the USGS Gale maps: read. No limits, credit asked for; it's in About.
- **A false cliff** of about 10 m, where USGS joined a fine height map to a coarser one, crosses the slope 1.8 miles south-east of the route. It's eased over 200 m.
- **For later:** on a slow connection the distance and climb wait for the ground's files, though the small route file has them. True of Perseverance too.
- **Left out:** flying between the rovers, the orbiters, a 3D rover, finer ground near the rover.

## Done when
- [x] Position, distance, climb and time checked against NASA's own figures for three sols, one the latest
- [x] Perseverance's page compared before and after: same pictures, same numbers
- [x] At least 20 sols of photos looked at: no blank, dark or half-missing frame
- [x] Each photo carries its camera, sol, time (where NASA gives when it was taken) and credit
- [x] NASA down, no photos, slow network, reduced motion each looked at
- [x] Screenshots at 375 / 768 / 1440 and a phone on its side reviewed, flaws fixed
- [x] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [x] Real copy in
