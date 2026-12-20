# Design system: Cosmoscope

> Written during the "Lock the system" step (step 4 in `docs/prompts.md`). Every screen follows this file. Change it on purpose, never by drift.

## Direction
**Countdown Clock.** The Kennedy Space Center press-site countdown clock: huge flat numerals that everyone watches, because time is the event. Cosmoscope's clock never stops at zero. It reads *now*, in amber, over a realistic 3D solar system on a warm black canvas.

**Reference:** SpaceX web and spacecraft UI. Take its near-black canvas, wide-tracked uppercase labels and hairline rules. Don't take its layout, logo or branding. The KSC countdown clock supplies the reason for those choices: big flat numerals in one warm color, on black.

**Directions considered and rejected** (full write-ups in `docs/directions.md`):
- *Neon HUD:* the space-app category default (cyan glow, glass panels, Orbitron). Dropped at step 2.
- *Black and white SpaceX:* a straight copy of the reference, the 2024–26 "premium dark minimal" default. With no accent, nothing says "now". Dropped at step 2. Its black, tracked uppercase and hairlines live on here, with a reason.
- *A Almanac:* precise and calm, but its paper rail and daily tables suit enthusiasts more than the curious public the brief puts first. It also squeezes the 3D scene into a window. Rejected at step 3. The idea of one row per day may come back as a detail view.
- *C Glass Plate:* the boldest, but its negative sky shows planets as flat dots, which conflicts with the owner's "realistic, high-quality 3D" requirement. Rejected at step 3.

## Tokens
```css
:root {
  /* Neutrals are warm-tinted toward the amber (hue 60–80). No pure #000, no pure #fff. */
  --bg:         oklch(14% 0.01 60);   /* clock-housing black: page and 3D clear color */
  --bg-raised:  oklch(18% 0.01 60);   /* ruler strip; backing for UI over busy 3D */
  --ink:        oklch(93% 0.01 80);   /* primary text: 16.2:1 on --bg */
  --ink-soft:   oklch(68% 0.01 70);   /* secondary text: 6.9:1 on --bg */
  --ink-faint:  oklch(46% 0.01 70);   /* minor ruler ticks, inactive marks. NOT text (2.8:1) */
  --line:       oklch(32% 0.01 60);   /* hairline rules */
  --accent:     oklch(80% 0.16 75);   /* sodium amber = NOW. 10.4:1 on --bg */
  --accent-ink: oklch(25% 0.06 70);   /* text on an amber fill: 8.4:1 */

  /* 3D scene (read by the renderer from CSS, so there's one source of truth) */
  --scene-orbit: oklch(38% 0.01 70);
  --scene-tick:  oklch(66% 0.01 70);

  --font-display: "Barlow Condensed", "Arial Narrow", sans-serif;
  --font-body:    "Barlow", system-ui, sans-serif;
  --font-mono:    "Martian Mono", ui-monospace, monospace;

  --space-1: 4px;  --space-2: 8px;  --space-3: 12px; --space-4: 20px;
  --space-5: 32px; --space-6: 52px; --space-7: 84px;

  --ruler-h:    64px;   /* 56px under 768px */
  --masthead-h: 64px;   /* 48px under 768px; sheets start below it */
  --rail-w:     280px;  /* selected-body rail, 768px and up */
  --inset:      var(--space-5);  /* overlay inset from the screen edges; --space-4 under 768px */

  --radius-none: 0;

  --ease-out:   cubic-bezier(0.2, 0.7, 0.2, 1);
  --dur-fast:   150ms;
  --dur-reveal: 600ms;
  --dur-flight: 1400ms;   /* read by the camera at runtime */

  /* Scene framing, read by the renderer: how far out the home view frames (scene units), and how far
     to shift the scene's center into the space the UI leaves free (fractions of the canvas). */
  --scene-frame:   25;    /* 14 under 768px: the overview fills a phone's narrower view */
  --scene-shift-x: 0.07;  /* 0 under 768px: the rail is a top block there, not beside the scene */
  --scene-shift-y: 0.08;  /* up, clear of the clock; -0.04 under 768px: a little lower, under the rail block */
}
```

## Type
- **Display: Barlow Condensed** (300, 400 for readout values, 500). A DIN-like grotesque drawn from California highway signs, so it reads as flat signage numerals like the KSC clock. Condensed, so the UTC time can run huge across a phone. Tabular figures, so live digits tick in place.
- **Body: Barlow** (400 and 500). Same family as the display face, one step wider, so readable sentences under the condensed numerals still feel like one system.
- **Labels: Martian Mono** (400). For small system text: units, timestamps, `┤ 98.5 M MI ├` readouts, `■ LIVE`. Its fixed-width digits keep live numbers steady.
- All numbers that change live use `font-variant-numeric: tabular-nums`.

| Role | Font | Size (≥768 / <768) | Weight | Case, tracking |
|---|---|---|---|---|
| Clock | Display | `clamp(84px, 15vw, 236px)` / `23vw`; ≤560 px tall: `clamp(48px, 16svh, 84px)` | 300 | –0.005em |
| Body name (h2) | Display | 52 / 32 px | 500 | UPPER, 0.06em |
| Readout value | Display | 26 / 20 px | 400 | tabular |
| Headline sentence | Body | 16 / 16 px | 400 (lead clause in --ink) | — |
| Wordmark | Body | 13 / 11 px | 500 | UPPER, 0.34em / 0.28em |
| Labels, units, dates | Mono | 11 / 11 px (never smaller) | 400 | UPPER, 0.08–0.12em |

- The clock-to-body jump is about 14x, and display weights contrast 300 against 500.
- Body text is at least 16 px on every screen. Sentences cap at 34 characters in the rail and 60–75 elsewhere.

## Layout
- **The scene fills the screen.** The 3D view is full-bleed on every breakpoint, and the UI is overlaid in fixed regions:
  - **Masthead** (top): wordmark left; right, `■ COMPUTED hh:mm:ss UTC · source`, then `SOUND` and `ABOUT`. The live dot, `COMPUTED` and the source name appear only on a view whose data is live: the Mars view shows only the UTC time until the raw-image feed is wired. On phones `COMPUTED` and the source name hide.
  - **Clock** (bottom-left, above the ruler): date line, the oversized time, then the state (`NOW` or `+12 d 04 h from now`). The time's top margin is `--space-4` minus 0.1em (the face's built-in space above the numerals) and its bottom margin `--space-3`, so the visible gaps are about 20 and 12 px at every size.
  - **Now Ruler** (bottom edge, full width): `--ruler-h` tall, `--bg-raised`, hairline top, `LAYERS` and `NOW` buttons at the right end. Hover and an open sheet underline the button's word; the color stays `--ink` (amber for `NOW` at now). Keys: ArrowRight and ArrowUp +1 day, ArrowLeft and ArrowDown −1 day, Shift for 30 days, PageUp and PageDown a year, Home returns to now; no End key, on purpose. Screen readers hear the slider as "Time shown", with the offset in words plus the shown day ("12 days 4 hours ahead, Fri 1 Jan 2027 UTC").
  - **Selected-body rail:** right side at 768 px and up (`--rail-w`), its top pinned `--space-6` below the masthead so the readouts stay put across bodies and window heights. Always backed (see below). In windows 840 px tall or less it starts `--space-4` below the masthead and hands the photos to the Details sheet, as on phones; at 720 px or less the headline goes to the Details sheet too; at 640 px or less the scale note hides, and the rail scrolls if it would reach past the clock panel's bottom edge (it then draws its own panel, same edges). These thresholds keep the tallest rail (Mars) `--space-4` or more above the scale note's panel. On phones it's a top block between masthead and scene. Its actions row: from 768 px up the links underline in `--line`, 3 px offset, on the same baseline as `MI · KM` (no border); on phones they keep the bottom border, which closes the readouts block. The Fly-to list marks the current body with `aria-current`, in `--ink` and underlined.
- **Short windows** (560 px tall or less, e.g. phone landscape or 200% zoom): the clock shrinks to `clamp(48px, 16svh, 84px)`. On phones the rail band drops its `SELECTED` kicker, tightens the readouts' padding to `--space-2`, scrolls, and ends `--space-2` above the clock's panel, so on load it shows the name and readouts whole and the fold falls under them. At 320 px tall the readout values are still cut (a known gap: a side rail would need the camera to frame the body left of it below 768 px). The page never scrolls.
- **Sheets:** from 768 px up a 360 px sheet on the right, between masthead and ruler; its content ends at `--inset` from the right edge, so Close lines up under About, and its top line is the masthead band's. An open sheet there makes the rail it covers inert. On phones a sheet covers everything between masthead and ruler (no partial height), and the rail under it is hidden. A sheet may carry a mono kicker above its title: the Details sheet is titled with the selected body, with the kicker `DETAILS`.
- **Page structure:** each view is a `<main>` with a visually hidden h1 ("Cosmoscope", "Mars surface"); the clock time is not a heading. `document.title` follows the view, and on a view change focus moves to the new view (back in the sky, to Go to surface; on Mars, to the h1). The Home headline in `docs/copy.md`, once written, replaces the sky h1's text.
- **Shift the scene, not the UI.** The renderer's view offset moves the scene's center into the space the overlays leave free (`--scene-shift-x/y`, per breakpoint). From 768 px up the horizontal shift is at least enough to center the scene left of the rail, `(--rail-w + --inset) / 2` of the canvas, and a selected body is framed to fit that free width. A selected body is also centred in the band above the clock, and framed to fit its height: from 768 px up the band runs from the masthead; on phones it runs from the rail block, and both edges sit `--space-3` past the rail and clock boxes, where their panels end. If the band is under 120 px the `--scene-shift-y` token is used instead (it eases there during the flight; the overview keeps the token). Never shrink the canvas to make room.
- **Backing over a planet.** UI floats on the sky. Where a planet's disk (4 px radius or more on screen) or Saturn's ring is behind a block of UI, that block gets a solid `--bg-raised` panel with a `--line` hairline. The rail and the scale note always have their panels, at every width, because orbit lines and stars otherwise read as rules and punctuation among the readouts and sit in the note's 11 px text. The masthead always has a full-width band, like the ruler's: a bottom hairline from 768 px up, none on phones, where the rail's panel is a full-width band joined to it (one line under the rail). Every panel uses the same inset, `--space-3`, so panel edges line up with each other; planet labels, single lines of 11 px text, use a tighter one (`--space-2` across, `--space-1` up and down). It fades in over `--dur-fast` (instantly under reduced motion). Never translucent, never blurred: frosted glass stays banned.
- **Readouts are ruled lines, not boxes.** The selected body's distance, light time and range rate, each a mono label and a value (Readout value type) with units inline in mono. From 768 px up they form a ledger in the rail: one line each, label left, value right on a shared baseline, `--line` hairlines between and around them. On phones they sit in one row of three equal columns across the rail, the last set flush right, and replace the headline sentence. Value to unit is `--space-1`, value pair to value pair (`8 MIN  43 S`) `--space-2`; units are tracked like the mono labels, with the word space in `M MI` pulled in. Values follow the time on the clock and are never amber. Miles by default; a `MI · KM` switch at the end of the rail's actions row changes every distance on the page and is remembered (docs/plans/units.md).
- **Labels avoid the UI and the planets.** Planet labels treat overlay regions, the selection bracket and other planets' disks (the Sun's with its glow) as obstacles. They try above right, above left, below right, below left, then the same without the value, first only where no day tick crosses them, and hide rather than overlap. A label that can only sit on ticks gets the solid backing. Only the selected body, the Sun and Earth carry a value. A ringed body's bracket frames its rings. Labels are recomputed only when the camera, canvas, body positions, day ticks, overlay boxes, store state or the wall-clock second change, and tick avoidance uses exact screen segments rather than sampled points.
- **Mars surface (v0):** the same grammar as the live sky: terrain behind, sol clock bottom-left, a photo strip in the ruler's place, the photo rail on the right. In windows 560 px tall or less the strip is 64 px, the photo rail sits on the right at every width (`min(--rail-w, 50vw - 1.5 × --inset)`) and scrolls above the strip, the sol clock fills the left, and the terrain placeholder hides its note.
- Spacing comes only from the scale. Overlay insets: `--space-5` at 768 px and up, `--space-4` below.
- No cards. Separate with hairline rules (`--line`), space and type. If text sits over a busy part of the scene, back it with `--bg-raised`, square-cornered.
- Radius is 0 everywhere: buttons, inputs, panels, photos. No pills.
- Breakpoints: 375, 768, 1024, 1440. Check each one.

## Color rules
- **Amber means now, and nothing else:** the live clock, the NOW button, the `■` live dot, and the ruler needle while at now; and today's tick on the ruler, which marks this moment (at now the needle is that mark, so the tick isn't drawn under it). When the visitor scrubs away from now, the clock, dot and needle turn `--ink`, today's tick stays amber where now is, and tapping NOW turns it all amber again. Selection, hover and focus are never amber.
- Selection uses `--ink`: corner brackets around the body and its label in `--ink`, with other labels in `--ink-soft`.
- Focus ring: 2 px `--ink` outline, 3 px offset.
- Text on an amber fill uses `--accent-ink`, never gray or black.
- `--ink-faint` is never used for text.
- Contrast: body at least 4.5:1 and large at least 3:1 (all current text tokens pass on `--bg` and `--bg-raised`; see the ratios above).

## 3D rendering
The owner's requirement: realistic and high quality. The scene is the art.
- **Bodies:** real surface maps. Globes face the way they really do: Earth by apparent sidereal time about its true pole and equinox of date, so its day side matches the real clock; the others by the IAU rotation model (pole and prime meridian W, Archinal et al.) via astronomy-engine. Venus's map is its cloud deck, which turns retrograde in about 4 days at an arbitrary phase. Jupiter and Saturn are flattened (6.5% and 9.8%). Earth's map is the Blue Marble for the month on the clock; close up, a new month's map loads only after the clock has rested for 1 s, and the previous month's shows until then. Relief from elevation data on Earth, Mars and Mercury (exaggerated ×3 on Mars and ×1.5 on Mercury, whose sharper elevation model needs less; credited as such), faded out over the last 3° around each pole. Earth: sun glint on open water only, cloud shadows, city lights only on the night side, under the clouds. Thin air shells sized to each atmosphere (Venus, Earth, Mars, Uranus, Neptune), blue at the limb with a narrow warm band at the terminator. Saturn's rings in its equatorial plane; the rings shadow the globe and the globe shadows the rings.
- **Light:** the Sun is the only light, computed in each body's shader as parallel sunlight (irradiance 1.02). Rocky bodies use Lommel–Seeliger shading (bright to the limb, like real photos), gas giants Minnaert limb darkening, the Sun Eddington limb darkening. Ambient 0.006, so night sides stay dark. ACES filmic tone mapping at exposure 1.05, 4× multisampling (2× at device pixel ratio 2).
- **Bloom:** only the Sun gets it (HDR color, bloom threshold 0.92, strength 0.12, easing to 0.05 close to the Sun; see Living surfaces). Nothing in the UI glows.
- **Living surfaces:** the Sun is an orange white-light photosphere: rounded, moving convection cells with soft darker lanes, in three sizes that each fade in only once the disk is big enough on screen to resolve them (all much larger and faster than real granules), strongest at the disk's centre and gone at the limb, under Eddington limb darkening. The two finer cell layers search 8 neighbouring cells instead of 27. Cell centres move on per-cell ellipses with no per-cell trig. Each finer layer wanders as far as its 8-cell search stays exact: 0.25 for the fine layer, which reads only the nearest centre, and 0.2 for the finest. The fine layer is also bent by the shared wobble, so its cells don't fall into rows. Its map keeps only a faint trace of large-scale mottling (its own colour and bright patches clipped to a hot spot); the trace is a shift in hue at constant luminance, so it never changes the bloom. A camera stops down close to the Sun, so its brightness eases from 3.1 at 10 radii and beyond to 1.3 at 1.5 radii, and bloom from 0.12 to 0.05 with it; it keeps its contrast instead of clipping to white. Far out, the middle of the disk sits well above the bloom threshold, not on it, so the halo stays the same size as the Sun turns or the clock is scrubbed. The corona has a few broad streamers along the Sun's equator and short faint plumes at the poles, as in eclipse photos, turning slowly: warm at the limb, pearl further out. Close up it dims and hugs the visible limb so the sky behind the UI stays dark. Labels keep clear of its glow, and the label backing treats the glow as part of the Sun, the Sun's own label included. Earth's clouds drift slowly east (0.003 rad/s, one turn in about 35 minutes) and change shape as they go; only thick cloud casts a shadow, and it follows. A faint blue in-scatter keeps the sunlit ocean from reading black. Jupiter's bands churn (the map warped by slowly changing noise, mostly along the bands); Saturn's are too soft to show it, so they don't. When the Sun is behind a planet with air, a thin warm ring lights the limb, brightest on the Sun's side; at dusk the air itself turns warm. All of it runs on one shared clock of real seconds, sped up, that only ever moves smoothly: it pauses while the tab is hidden and never wraps. It is not real time; the About sheet says so. Ground rotation and positions stay on the real clock.
- **Sky:** a galactic star map rotated into the ecliptic frame with the J2000 matrix, centered on the camera so stars sit at infinity. After tone mapping, every pixel is lifted to at least `--bg`, so the empty sky is the page's warm near-black, never `#000`.
- **Motif in the scene:** orbit hairlines in `--scene-orbit`, and day ticks in `--scene-tick` for 30 days either side of the shown day (longer every 10th day). Ticks within 1.8 radii of the body are left out: the body marks today, and ticks bunched on an enlarged disk read as rings. A body's own orbit and ticks hide when the camera is within 30 radii of it.
- **Honest scale:** distances use a square-root scale and planet sizes are enlarged. Say so in the scale note (bottom-right at 768 px and up, on a panel the rail's width that shares its left and right edges; in the info sheet on phones).
- **Textures:** KTX2 (ETC1S color, UASTC normals), built by `npm run textures`. 1k maps for every body in the overview; the body the camera has flown to and the one before it load the largest tier the device takes (the opening overview's default selection stays at 1k until a flight goes to it): 8k where the GPU allows 8192 px textures and the device reports 4 GB of memory or more, otherwise 4k, which browsers that don't report memory (Safari, Firefox) get. Picking the Sun doesn't count; its maps follow the camera's distance (see Phone budget). Jupiter, Saturn, Venus and the Sun top out at 4k, Uranus and Neptune at 2k (no better maps exist). Credit every source in the about sheet.
- **Zoom limit:** the camera may come no closer than the distance where the loaded map still gives one texel per device pixel at the disk's center. The Sun's surface is drawn, not mapped, so its limit is 1.5 radii, where its close-up exposure is set (the disk then fills the screen).
- **Phone budget:** pixel ratio capped at 2; while the Sun's disk covers the whole frame, the scene renders at a pixel ratio of at most 1.5 (the canvas stays at its own ratio; the composer upsamples). The composer follows the canvas's ratio, not `window.devicePixelRatio`, and is sized in whole device pixels, floor(css size × ratio), like the canvas. 64×32-segment spheres (surface, cloud deck, air shell) except the body the camera follows: 256×128 surface and clouds, 128×64 air shell. The body before it keeps its large maps on 64×32 spheres. The Sun is never flown to: it gets the 256×128 sphere and its largest map only while the camera is close enough that its 1k map would show texels (about 14 to 27 Sun radii, depending on screen height) and the Sun is in view, and drops back a little farther out. Bloom at half resolution.

## Motion
- **One page-load reveal:** the scene fades in from `--bg` (Sun first), then the clock, rail and ruler appear in a staggered sequence over `--dur-reveal`. Nothing else animates in.
- **Camera flights:** `--dur-flight` with cubic ease-out, read at runtime, so changing the token changes the flight. The camera keeps following the selected body as time moves.
- **The clock ticks:** digits swap each second in place, with no roll or fade.
- **Ruler:** dragging moves time directly under the finger, continuously, with no snapping except to now: a drag that ends within one ruler pixel of now snaps to now. Tap or click a spot on the ruler to move the needle by whole days to the tapped day (under 6 px of travel counts as a tap; a tap within half a day-tick of the needle changes nothing). One pointer at a time: a second finger is ignored.
- **Hover** changes color or underline only, never scale. Hover styles apply only under `(hover: hover)`, so a tap on touch never leaves a control looking on or selected.
- No bounce or elastic easing. No scrolljacking.
- **Surface motion:** see Living surfaces under 3D rendering. Slow and continuous, never pulsing.
- **`prefers-reduced-motion`:** the reveal is instant, camera flights become cuts, clouds (Earth's deck, Venus's cloud map) stop drifting, and the living surfaces freeze (one still frame); where each globe faces still follows the displayed time, like positions. The scene renders on demand: once a second as the clock moves, and on input, a selection, a scrub or a resize. It stops rendering a static frame 60 times a second. The clock still ticks, because it's data, not decoration.

## Sound (owner's choice, kept after a listen 2026-12-15)
- **Off by default.** The masthead switch turns it on; the choice is remembered, and a remembered "on" waits for the visit's first click, tap or key press (browsers block audio before one). Silent in a background tab.
- **One loop per body**, designed for Cosmoscope and synthesized in the browser (`src/audio/recipes.ts`): the Sun burning, Mercury's hot rock ticking, Venus's thunder and acid drizzle, Earth's crowd, laughter, fairground waltz and birds, Mars's wind and sand, Jupiter's storm, lightning and radio whistlers, Saturn's ice chimes, Uranus's cold chord, Neptune's howling wind. All loops are levelled to the same loudness.
- **Fly-in:** a whoosh, then the new loop crossfades in over 1.2 s.

## Signature
- **The one idea:** Everything is where it is right now.
- **Signature feature:** the Now Ruler (see `docs/brief.md`, `docs/idea.md`).
- **Repeated motif:** graduation ticks, one per day. They appear on orbits in the scene, as the Now Ruler, as tick brackets around label values (`┤ … ├`), and in the selection corner brackets. One display moment: the clock's seconds tick with the ruler.
- **Imagery:** the realistic scene and NASA/JPL photos (public domain, credited "NASA/JPL-Caltech" and so on). Historical art (Galileo 1610, Trouvelot 1877, Pale Blue Dot) is shown as a warm-white-on-black duotone (`--ink` on `--bg`), never in amber, because amber is for now. Each image gets a small credit caption. No stock.

## Defaults and bans
Why each of these is listed, and what to do instead: `docs/LOOK.md`.

The problem is never one font or color. It's picking **whatever is most likely** without deciding. So there are two tiers.

### Defaults: allowed only on purpose
Any of these can be the right call. None of them may be used *because it's the default*. To use one, add a line under **Chosen on purpose** below saying why it fits this brief, better than the alternatives you considered. No line, no use.

**Type**
- Inter, Roboto or Geist (fine as a deliberate body or UI face; not as the only typeface by reflex)
- Italic serif display headline

**Color**
- Cream background, serif display, forest/sage-green primary (watch for any two together)
- Indigo / violet primaries (`indigo-*`, `violet-*`, `#6366f1`, hue ~255–280)
- Gradients and gradient text (`bg-clip-text text-transparent`)
- Glow shadows on dark backgrounds
- Pure white `#fff`: fine as a page or surface color, or as text on dark or accent fills. Within reason: say where it's used, keep the other neutrals tinted, don't stack white cards on a white page, and avoid stark white text on near-black for long reading

**Components & layout**
- Stock shadcn/Tailwind styling (`rounded-lg border bg-card shadow-sm`, slate base)
- Large uniform rounding (`rounded-2xl`), pill buttons
- Centered hero + 3 feature cards + CTA
- An icon above every heading

**Motion**
- Fade-up reveals on sections; hover scale

**Fine when they fit:** mesh/aurora backgrounds, bento grids, glassmorphism.

### Chosen on purpose
- Glow on a dark background, in the 3D scene only: bloom and the corona on the Sun, and atmosphere rims on planets with air. This is how a camera actually records the Sun and an atmosphere, and the brief requires a realistic scene. Never on UI text, borders, buttons or labels.

### Hard bans
Almost never right, whatever the brief:
- Emoji as icons
- Pure black `#000` (use a tinted near-black)
- Gray text on colored backgrounds (use a darker shade of that color)
- Nested cards
- Bounce/elastic easing; scrolljacking; animating every element
- Mixed padding, near-miss alignment, text overflow
- Filler copy: "Unleash", "Supercharge", "Seamless", "Elevate", "Empower", "Journey", "Boost your workflow"; any line a competitor could use unchanged
- **Cosmoscope-specific:**
  - Amber used for anything except "now".
  - Sci-fi display fonts (Orbitron, Exo, Audiowide).
  - Cyan HUD color schemes or frosted-glass panels over the scene.
  - Fake data: no hard-coded positions, distances or times in committed code. Every number comes from a source with a timestamp.

Add to either tier when a new default shows up. The fingerprint moves over time.
