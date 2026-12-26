# Plan: a new loading screen

**Status:** Dawn is built. Different from the plan: eleven views, not eight (midsummer needed more); each pair of pictures is 110 to 155 KB on a phone and 142 to 242 KB on a desktop, and the Sun's glow adds 25 KB to either; the Sun rises from behind Earth's edge, not on it. Not checked: smoothness on a real phone, Safari and Firefox, a screen reader.

Playable demo of three directions: Dawn, Line-up, Clock (link in chat). This plan is for **Dawn**, the recommended one.

## Goal
The first thing a visitor sees should already be space, not a gauge. Today it's a blank page, then a thin dial with small type, and a count that waits at 0 to 14 % and jumps to 93 %.

## Directions
1. **Dawn (recommended).** Earth's edge fills the lower half, city lights on. As the maps arrive, sunrise crosses the ground from the east. At 100 % Earth drops away, the clock goes to its place on the page, and the flight in starts. It's the one idea made visible: the planet you're on, as it is right now.
2. **Line-up.** The Sun and eight planets in a row, each an empty ring until its own map is in, then lit. The most literal progress, but small and crowded on a phone.
3. **Clock.** The time across the whole screen, its digits filling with the Milky Way; the camera goes through one. Closest to the Countdown Clock, but the clock loses its amber while it loads.

## Approach (Dawn)
- **Layout:** the logo and wordmark already in the masthead, so they no longer glide. Clock in amber at `--clock-size`, at the left inset, in the dark sky above Earth. Its state line reads "Loading planet maps 43 %", then `NOW`. A hairline along the ruler's top edge fills with it, in `--ink`.
- **Where it's dawn:** eleven views round the globe (eight in the first plan; midsummer needed more). The page loads the one nearest to sunrise at this moment. The light then moves with the loading, not with the clock, and About says so.
- **Pictures:** made by a script from the maps the site already uses (Blue Marble, Black Marble, the cloud map), a night and a day picture for each view, in a wide and a tall cut. Budget: 150 KB on a phone, 250 KB on a desktop, for the pair. The night one comes first.
- **No blank start:** the background, the logo and Earth's night picture are in the page's own HTML, before any script. The clock joins when its font and the small first script are in.
- **Honest progress:** counted in bytes, not files, so it moves steadily. Nothing invented.
- **The way out:** `--dur-glide`, one ease. Earth leaves first, so the clock never crosses it. The flight in is unchanged.
- **Kept from today:** at least 1.8 s on a first arrival; the UI comes in after 12 s whatever happens; the message and Reload if it can't load; screen readers get the same progress bar.
- **Later visits in a session:** the same screen, only as long as loading takes, no flight.
- **Reduced motion:** Earth is still, the light moves in steps, then a cut.
- **Goes:** the dial, the seconds ring, the big shaded logo on this screen. The logo files don't change.

## Files touched
- `src/ui/Loader.tsx`, `src/ui/loader.css`, `src/state/arrival.ts` (bytes), `src/scene/textures.ts` (reports them), `index.html`
- `scripts/build-dawn.py` and `public/dawn/` (new)
- `docs/DESIGN.md` (The loading screen, The way in, Logo, the `--dial` and `--mark-large` tokens), `docs/copy.md` (About line)

## Risks / open questions
- The pictures share the connection with the maps: about 10 % more to download before the first view. Checked on a slow connection before it ships.
- Short, wide windows leave little sky: Earth sits lower there.
- Over an ocean the city lights are few. The views are picked with land in them where there is any.
- Smoothness on a real phone can't be checked here.

## Done when
- [x] Screenshots at 375 / 768 / 1440, plus 320 × 640 and 844 × 390, as frame sequences, flaws fixed
- [x] On a slow connection: Earth shows before the script, and the count never stands still then jumps
- [x] The clock and logo end exactly on the page's own
- [x] Reduced motion, the 12 s limit, no WebGL and offline each checked
- [x] `scripts/slop-scan.sh` clean, Defaults and bans checked by eye
- [x] A fresh code review and a fresh render review, then a third fresh pass over the fixes
