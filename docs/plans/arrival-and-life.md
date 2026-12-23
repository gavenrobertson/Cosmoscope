# Plan: first arrival, logo, sound, and a scene that visibly lives

Owner's request (2026-12-15): grand animations and a loading screen on first load, a logo, a sound for each planet you fly to (fire for the Sun, life for Earth), and lighting you can see working: clouds moving, the Sun's surface burning.

## Goal
Make the first ten seconds and every fly-in feel like arriving somewhere, so "Fly the live system" lands with awe. Each part still has to fit the tone (awed, quiet, precise; not a cartoon space game) and the one idea (everything is where it is right now).

## Approach

Built in four steps, one at a time, each screenshotted and reviewed before the next.

### 1. A scene that visibly lives (first, because the others frame it)
- **Sun:** a boiling surface. Animated granulation (convection cells about 1,000 km across, turning over in minutes, sped up so you can see it), darker sunspot-like cells, a brighter limb glow and a soft corona past the edge. It's a shader on the existing sphere, with bloom already there. Seen in white light it looks like SDO and DKIST footage, not cartoon flames.
- **Earth:** the cloud layer drifts slowly against the ground, so a close-up is visibly alive. The ground stays on true sidereal time, so day and night remain real. Also sunglint on the oceans: a bright spot where the Sun reflects, moving as you orbit the camera.
- **Jupiter and Saturn:** bands flow at slightly different speeds by latitude, as they really do, so the belts shear slowly.
- **Light:** a thin bright rim on the night-side edge where the Sun lights the atmosphere from behind, and a subtle flare when the Sun is in frame. The flare is a camera artifact, allowed by "glow in the 3D scene only". No flares on UI.
- **Reduced motion** stops the boiling, drift and flow (DESIGN.md already says clouds and planets stop spinning).

### 2. Logo
- A mark built from the site's own motif, the orbit ring of tick marks with one body on it, read as a scope reticle. Plus the wordmark COSMOSCOPE in the existing masthead lettering.
- I'll draw three variants as SVGs for you to choose from, then make the favicon and app icon from the chosen one. No borrowed branding (brief: don't take SpaceX's logo).

### 3. Loading screen and first-arrival flight
- **Loading screen:** on near-black: the logo, the UTC clock already ticking (it's data, so it can run before the scene does), and a thin tick-mark progress line that fills with the real bytes of the overview textures. No fake progress, no spinner.
- **Arrival flight, first visit in a session:** the camera starts far out among the stars, with the Milky Way band in view. The Sun brightens as you approach, the orbits draw in, and you settle into the home view over about 5 s. Then the clock, rail and ruler appear (the existing reveal).
  - Any click, key or touch skips to the end.
  - Reduced motion: a straight cut.
  - Later visits in the same session: the normal reveal.
- This changes the DESIGN.md motion rule "One page-load reveal ... Nothing else animates in", which I'll amend.

### 4. Sound (needs your decision; see open questions)
- **Off by default.** Browsers block sound until the visitor clicks, and many people browse on silent anyway. A `SOUND` switch in the masthead turns it on, and the choice is remembered.
- When you fly to a body, its sound fades in under a second and crossfades from the last one. It stays quiet and loops with no audible seam.
- A small caption in the rail says what you're hearing and where it came from.
- **Recommended source: real recordings and sonifications of space data from NASA (public domain), so the sound tells the truth like the rest of the site.** Candidates to verify, one per body:
  - Sun: SOHO helioseismology, the Sun's acoustic "hum"
  - Earth: Van Allen Probes "chorus" radio waves, which sound like birdsong
  - Mars: Perseverance's own microphone, wind in Jezero crater
  - Jupiter: Juno radio emissions
  - Saturn: Cassini radio emissions
  - Uranus and Neptune: Voyager 2 plasma waves
  - Venus: Parker Solar Probe's radio pass
  - Mercury: no recording that I know of, so silence, which says something too
- **Alternative (your original idea):** designed effects, such as a fire roar for the Sun and city and fairground ambience for Earth. These would need licensed sound files (CC0 or bought). They also pull toward "cartoon space game", which the brief rules out, so I'd recommend against them.

## Files touched
- `src/scene/shaders.ts`: Sun granulation, sunglint, band flow, atmosphere rim
- `src/scene/Body.tsx`: cloud drift
- `src/scene/Effects.tsx`: flare
- `src/scene/CameraRig.tsx`: arrival flight and skip
- `src/ui/Loading.tsx`, `src/ui/Logo.tsx`, `src/ui/SoundToggle.tsx`, `src/audio/`: new
- `public/audio/`: sound files
- `public/favicon.svg`, `index.html`
- `docs/DESIGN.md`: motion rules, sound section, logo
- `docs/copy.md`: loading and sound microcopy, sound captions
- Credits sheet: one line per sound

## Decided
- **Step 1 built (2026-12-15):** Sun boiling surface and corona streamers, Earth cloud drift with moving cloud shadows, gas-giant band churn, backlit atmosphere rims, one shared motion clock frozen under reduced motion. Changed from the plan: the bands churn with noise rather than shear by latitude; no lens flare (the corona and bloom carry the Sun, and a flare would add a UI-like shape over the scene). Sun glint on oceans was already there. The About sheet notes that surface motion is sped up.
- **After the fresh review (2026-12-15):** the motion clock no longer wraps every 2 hours (it would jump), and reduced motion now takes effect mid-visit. The Sun is a white-light photosphere with visible granulation and exposure that eases off close up; the map's hot spot is gone. The corona is equatorial streamers and polar plumes, not an even sunburst, and the label backing covers its glow. The backlit rim is thin, warm and brightest on the Sun's side. Clouds drift at half the speed and change shape. Band churn is on Jupiter only (it had also reached Venus, Uranus and Neptune). Noise uses a hash without sin() so it stays clean on phones.
- **After the second fresh review (2026-12-16):** the Sun's label keeps clear of the corona glow, and is backed when it can't. Bloom eases off close to the Sun in the same frame as its exposure, so nothing lags a frame. The corona dims close up and runs warm at the limb to pearl further out. Granules are rounded with soft lanes, with a third, finer size for the closest views. Only thick cloud shadows Earth, and a faint in-scatter keeps the ocean blue. Units: the switch's right edge lines up with the readouts, a switch shows at once in the scene labels, and 999.97 million reads 1.00 billion.
- **After the third fresh review (2026-12-19):** the Sun's exposure, bloom, corona and glow size are set once a frame before anything draws, so they no longer freeze while the Sun is off screen. The glow's keep-out uses the disk's true size close up. Labels other than the selected body, the Sun and Earth no longer keep a stale distance. Labels keep off day ticks, or are backed. Unselected label names are `--ink-soft`. A followed body is centred above the clock and fits that height. The overview stops 1.5 radii from the Sun. The `■` dot turns ink when scrubbed, and today's ruler tick no longer sits beside the needle.
- **After the full audit (2026-12-20):** the Sun's halo keeps one size (the disk sits well above the bloom threshold at a lower strength, and the map's mottling shifts hue, not brightness), its finer cells cost less, and the scene drops to a pixel ratio of 1.5 while the Sun fills the frame. Globes face the way they really do (Earth by apparent sidereal time, the rest by the IAU rotation model), Jupiter and Saturn are flattened, and fine spheres and the largest maps go only to the body the camera has flown to. Under reduced motion Venus's clouds stop too, and the scene renders only when something changes. The Now Ruler gained tap-to-day and more keys, views now set the title and move focus, short windows got their own layout, and DESIGN.md and copy.md now match the code.
- **Step 3 built (2026-12-22),** at the owner's request ("super grandiose loading animation", "smooth, ease in and out"). Changed from the plan: the progress is a dial of the year, not a line; it counts files in, not bytes; the flight takes 7.6 s, not 5, because it dives among the planets before the overview; a tap hurries it instead of cutting it. The logo (step 2) is still to come: the loading screen uses the wordmark.
- **Step 2 built (2026-12-23), logo:** the owner first picked B, the C, then changed to C, the sighted planet (`docs/logo/options.png`). It's in the masthead, on the loading screen (the brackets close on the planet as it turns into the light, then the logo glides to the masthead), the browser tab and the phone home screen. On phones under 410 px wide the masthead's time makes room for it; the big clock shows the same second. The loading clock is capped so its digits stay inside the seconds ring in wide, short windows.
- **Sound (owner, 2026-12-15):** designed effects, tried first and kept after the owner listened (2026-12-15). NASA recordings are no longer planned. Built first, ahead of steps 1–3: synthesized in the browser with Web Audio, so there are no files to license and nothing extra to download. Each loop takes 0.2–6.5 s to generate in the cloud test browser, only once sound is on and only for the bodies visited.

## Risks / open questions
- **Sound direction:** real NASA recordings (recommended) or designed effects? The brief's tone currently rules out the second.
- **Accuracy vs. visible motion:** sped-up granulation, cloud drift and band flow aren't real-time. I'd say so in the About sheet ("surface motion sped up so you can see it") so "everything is where it is right now" stays true for positions, times and numbers.
- **Phone performance:** the Sun and flare shaders need to stay within the phone budget, with cheaper noise and no flare on small screens if needed. I'll test frame time, though the software renderer in the cloud session can't measure a real phone.
- **Load weight:** audio adds roughly 0.5–1 MB per body. It's streamed only once sound is on, never on first load.
- **Source checks:** every recording's origin and licence gets verified before it ships. Any I can't verify is dropped.

## Done when
- [ ] Each step screenshotted at 375 / 768 / 1440 (and the arrival flight as a frame sequence), flaws fixed
- [ ] `scripts/slop-scan.sh` clean
- [ ] Defaults and bans checked by eye; DESIGN.md amended where this plan changes a rule
- [ ] Reduced motion: arrival is a cut, surfaces still; sound never autoplays
- [ ] Fresh code and render review after each step
- [ ] Real copy in (loading, sound switch, captions, credits)
