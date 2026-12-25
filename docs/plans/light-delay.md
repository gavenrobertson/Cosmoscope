# Plan: the Light delay layer

## Goal
"Everything is where it is right now" has a catch: you can't see it that way, because light takes time to reach you. This layer shows the light on its way (`docs/idea.md`, proof 2). It also replaces the last placeholder box in the Layers sheet.

## The problem to solve
At true speed there's little to watch: Mars's light takes minutes to get here, and Voyager 1's takes a day. A sped-up pulse alone would be a made-up animation. So there are two parts: the light at its **real speed**, always, and a way to **run the clock faster** and watch one pulse arrive. The clock really runs, the planets move with it, and the speed is on screen, so nothing shown is false.

Worked out for 25 Dec 2026, 12:00 UTC, on the site's own positions:

| From | Light takes | Clock speed | You watch for |
|---|---|---|---|
| Europa Clipper | 1 min 14 s | ×10 | 7 s |
| Mars | 8 min 2 s | ×60 | 8 s |
| The Sun | 8 min 10 s | ×60 | 8 s |
| Jupiter | 38 min 57 s | ×300 | 8 s |
| Neptune | 4 h 8 min | ×1,000 | 15 s |
| Voyager 1 | 24 h 3 min | ×10,000 | 9 s |

## Approach

### 1. The light, at its real speed
- A line from the selected body to Earth, following the light's real path. For Earth, from the Sun.
- **The ticks on it are the light.** Each one left a minute after the one ahead, and crawls towards Earth at true speed. From an hour of light time they're ten minutes apart, and from ten hours, an hour. Same motif as the orbits' day ticks: one tick, one unit of time.
- Line in `--scene-orbit`, ticks in `--scene-tick`. No amber (it means "now") and no glow (DESIGN.md allows it only for the Sun and air).
- The line starts where the body was when the light left, and ends at Earth now.

### 2. Watch it cross
- A text button, `WATCH IT CROSS`, in two places: under the Details headline, where the page has just said "Its light left 8 minutes ago.", and under the switch in the Layers sheet. The rail doesn't grow. Pressing it from Details turns the layer on. On phones the sheet closes.
- The camera draws back until the body and Earth are both in the free band. The visitor can still turn and zoom.
- A pulse leaves: a short bright `--ink` stretch of the line, not a dot, so it isn't taken for a spacecraft. The clock runs at one of a few round speeds, picked so a crossing lasts about 5 to 17 seconds.
- **The counter goes in the clock's bottom line,** in place of the offset, so nothing changes height: `LEFT MARS 3 MIN 12 S AGO`, or `LEFT 3 MIN 12 S AGO` on phones. The speed sits after the date: `FRI 25 DEC 2026 · UTC · ×60`.
- **It arrives:** the line reads `REACHED EARTH AFTER 8 MIN 2 S` for four seconds, then the clock glides back to where it was. Escape, NOW, the ruler or picking another body stops it at once.
- It works from any time on the clock, past or future.

### 3. The switch
- `LIGHT DELAY OFF` / `LIGHT DELAY ON`, under Spacecraft, off at first and remembered. Off: "Shows the light on its way to Earth, at its real speed." On: "Each tick is light that left a minute after the one ahead." The unit follows the ticks.
- For a spacecraft the words say "signal", as the Details headline does.

### 4. Reduced motion
The line and ticks show and move once a second with the clock. `WATCH IT CROSS` is replaced by the sentence "The light leaving now arrives at 12:08:02 UTC."

### Not in this plan
Riding along with the pulse, sound for it, light between two planets, and drawing planets where they *appear* instead of where they are.

## Files touched
- `src/lib/light.ts` (new: the path, the crossing time, the ticks, the speed), `src/state/crossing.ts` (new: runs the clock, stops it)
- `src/scene/Light.tsx` (new), `CameraRig.tsx`, `LabelUpdater.tsx`, `registry.ts`, `Scene.tsx`
- `src/ui/LightLayer.tsx` (new), `Clock.tsx`, `src/state/store.ts`, `src/state/glide.ts`, `src/views/LiveSky.tsx`, `live.css`
- `docs/DESIGN.md`, `docs/copy.md`, `docs/plans/rail-redesign.md` (its parked idea B is settled here)

## Order of work
1. The path and times, checked against Horizons.
2. The line, ticks and switch, as a plain first version to look at.
3. Watch it cross.
4. Fresh review, then the preview.

## Risks / open questions
- **Uneven speed on screen.** Distances are on a square-root scale, so light seems to speed up near the Sun: 1.8 times between Mars and Earth, about 30 times from Voyager 1. The ticks spread out to match, and the scale note covers it, but some people will wonder.
- **Two light times.** The readout is for light arriving now; the pulse is light leaving now, and Earth moves meanwhile. They differ by up to about 5 seconds (Voyager 2), under a second for the inner planets. The counter always shows the pulse's own.
- **Real speed looks still.** From far out the ticks move less than a pixel a second. That's the point of the layer, but it needs Watch it cross beside it.
- **Two switches on at once.** With Spacecraft on too, the line adds to an already busy view near the Sun.

## Done when
- [ ] Crossing times match Horizons to the second for four bodies, two of them spacecraft
- [ ] The pulse reaches Earth when the counter says so, for all 16 bodies plus the Sun to Earth
- [ ] Stopped by Escape, NOW, the ruler, another body and switching off, with the clock where it should be each time
- [ ] With the layer off, every planet and spacecraft view is as before
- [ ] Keyboard and screen-reader names; the counter isn't read out every second; reduced motion as above
- [ ] Screenshots at 375 / 768 / 1440: the line, mid-crossing, arrival, the Layers sheet, Voyager 1; flaws fixed
- [ ] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [ ] Fresh code and render review
