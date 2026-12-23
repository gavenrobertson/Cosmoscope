# Plan: the Spacecraft layer

## Goal
The brief's primary action promises "the Sun, planets **and spacecraft** where they actually are right now, and tap anything to travel to it". This adds the spacecraft, and removes a placeholder box from the Layers sheet. The payoff is Voyager 1: turn the layer on, the view draws back past Neptune, and there it is, a light-day away.

## Which spacecraft
Checked against JPL Horizons on 2026-12-23. Eight are far enough from any planet to have a place of their own in the scene:

| Spacecraft | From Earth on 23 Dec 2026 | Horizons has its path |
|---|---|---|
| Voyager 1 | 16.13 B mi, 24 h 3 min of light | 1977 to 2100 |
| Voyager 2 | 13.53 B mi, 20 h 10 min | 1977 to 2100 |
| New Horizons | 6.26 B mi, 9 h 19 min | 2006 to 2050 |
| Lucy | 563 M mi, 50 min | 2021 to 2033 |
| Parker Solar Probe | 138 M mi, 12 min | 2018 to 2033 |
| Psyche | 126 M mi, 11 min | 2023 to 2029 |
| Juice (ESA) | 49 M mi, 4 min | 2023 to 2031 |
| Europa Clipper | 12 M mi, 1 min | 2024 to 2034 |

**Left out, though `docs/idea.md` names some of them:** Webb, Juno, BepiColombo and the Mars orbiters. The scene enlarges planets, so these fall inside their planet's own disc: Webb would sit a fifth of the way from Earth's centre to its drawn edge. Moving them out to be seen would break "everything is where it is". They could come later as a short list in that planet's Details ("At Mars now"). MAVEN can't be shown now: its path in Horizons ends in March 2026.

## Approach

### 1. The paths
- **A dated data file, no server.** `npm run spacecraft` asks Horizons for each path, one request at a time, keeps only the points needed to stay within 10,000 km of it, and writes one file with the source and the date it was fetched. Tested: Voyager 1's 44,675 daily positions reduce to 83 points, New Horizons' to 43, Europa Clipper's to 670, Parker's to 1,228.
- **Why not live requests:** Horizons doesn't let browsers call it directly, and a path only changes when a craft manoeuvres. 10,000 km is about 6,200 miles, under a tenth of the last digit shown on any distance of a million miles or more.
- **Not hard-coded numbers:** the file is generated, never edited, and the site shows its source and date (DESIGN.md's ban on fake data). To stay fresh it's fetched again before each publish; a scheduled refresh can come with the real deploy.
- It loads only when the layer is first turned on.

### 2. In the scene
- **Marker:** a small square in `--ink`, the same size on screen at any distance, so it never passes for a planet. A label like the planets' (`VOYAGER 1 ┤ 16.13 B MI ├`), under the same rules for keeping clear of things. Planets' labels win when there's no room.
- **Path:** the last year of each craft's path as an orbit hairline. The selected craft shows its whole path since launch, with a tick a year, so Voyager's turns at Jupiter and Saturn can be seen. Nothing in amber.
- **The clock moves them.** Drag the ruler back to 1979 and Voyager 1 is at Jupiter. Before launch, or after its path ends, a craft isn't drawn.
- **Turning the layer on** draws the camera back, over `--dur-flight`, until all eight are in view. Turning it off brings back the overview. A visitor who's following a planet stays with it.

### 3. The Layers sheet
- The box becomes a switch, `SPACECRAFT OFF` / `SPACECRAFT ON`, like Motion. Off at first; remembered.
- When on, a ruled list under it: a row per craft, name left, distance right. A row flies there (on phones the sheet closes). The rail's own Fly-to list stays planets only, so the rail keeps its height.
- Under the list: "Webb, Juno and the Mars orbiters are inside their planet's disc at this scale, so they aren't shown."

### 4. Flying to one
- The camera stops just past the craft, **looking back at the Sun**, with the planets where they are. From Voyager 1 the whole solar system fits in front of you.
- The rail works as for a planet: name, distance, light time, closing or receding. No photos row. Links work too (`?body=voyager-1`).
- Details: a headline ("Voyager 1 is 16.13 billion miles away. Its signal takes 24 hours and 3 minutes to reach Earth."), the launch date, the day-by-day table, and "Path from JPL Horizons, fetched 23 Dec 2026."
- If the clock is outside a craft's path while it's selected, the readouts give way to one line: "Not launched until 5 Sep 1977." or "Its path is known until 13 Mar 2033."
- **If the file doesn't load:** the switch stays, with "Spacecraft didn't load." and Try again.

### 5. Later, not in this plan
- **3D models of the craft.** Only Parker's turned up on NASA's 3D site as a ready web model (0.4 MB); its Voyager and New Horizons pages offered print files, and the other four had no page at the addresses tried. One detailed craft beside seven squares would look unfinished, so this needs its own search.
- Pale Blue Dot at Voyager 1 (`docs/idea.md`), and the Light delay layer.

## Files touched
- `scripts/build-spacecraft.mjs`, `public/spacecraft/paths.json` (new, generated); `package.json`
- `src/lib/spacecraft.ts` (new: positions between points, readouts), `src/lib/astro.ts`
- `src/scene/Spacecraft.tsx` (new), `CameraRig.tsx`, `LabelLayer.tsx`, `LabelUpdater.tsx`, `registry.ts`
- `src/ui/SpacecraftLayer.tsx` (new), `BodyRail.tsx`, `Readouts.tsx`, `Headline.tsx`, `DayTable.tsx`
- `src/state/store.ts`, `src/state/router.ts`, `src/views/LiveSky.tsx`, `src/views/live.css`
- `docs/DESIGN.md`, `docs/copy.md`; `worker/index.ts` (its note about a planned Horizons route)

## Order of work
1. Paths and positions, checked against Horizons before anything is drawn.
2. Markers, labels, switch and list, as a plain first version to look at.
3. Flying there, rail and Details.
4. Fresh review, then the preview.

## Risks / open questions
- **Default off or on?** Off, as planned: the opening view stays calm and its labels already have little room. The cost is that some visitors won't find it. On would match the brief's wording more closely.
- **Crowding near the Sun:** four or five craft share the space inside Mars's orbit. Labels that don't fit are hidden, so some craft will be bare squares until you zoom in. The list still names all eight.
- **Phones:** with Voyager in view, Neptune's orbit is under half the width it has now, so the inner planets bunch up. If that looks bad at 375 px, phones keep the current view and show Voyager only when you fly to it.
- **"Selected" has only ever meant a planet.** Flight, labels, sound, photos and links all assume it, so this touches many files. Each planet needs a check that nothing changed.
- **Predictions:** future positions are JPL's planned paths and can shift after a manoeuvre.

## Done when
- [x] At 20 random dates per craft, distance agrees with Horizons to within 10,000 km
- [x] Voyager 1's light time matches Horizons to the minute; its Jupiter flyby shows on 5 Mar 1979
- [x] Before launch and after the path's end seen for one craft each; the failed state seen by blocking the file
- [x] Every planet still flies, reads and links as before
- [x] Keyboard and screen reader names for the switch, list and rail; reduced motion makes the camera moves cuts
- [x] Screenshots at 375 / 768 / 1440: layer on, Voyager 1, Parker, the Layers sheet; flaws fixed
- [x] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [x] Fresh code and render review

## Status
Built 2026-12-23. Differences from the plan: the overview keeps the planets' framing where the spacecraft would leave Mars's orbit under `--space-5` across (small phones, short windows), and at a planet the view swings to its sunlit side. Worst sampled error 8,053 km (Psyche at Mars). Voyager 1's light time reads 24 h 02 min, rounded down like every light time. Not checked: a screen reader, a real phone. The fixes to the last review's findings were tested, not reviewed again.
