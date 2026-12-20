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
  --sheet-w:    360px;  /* side sheet, 768px and up; the scene's focus frame ends --space-3 left of it while one is open */
  --inset:      var(--space-5);  /* overlay inset from the screen edges; --space-4 under 768px */

  --radius-none: 0;

  --ease-out:   cubic-bezier(0.2, 0.7, 0.2, 1);
  --dur-fast:   150ms;
  --dur-reveal: 600ms;
  --dur-flight: 1400ms;   /* read by the camera at runtime */

  /* Scene framing fallbacks, read by the renderer when the free band can't be measured or is under 120 px:
     how far out the overview frames (scene units) and how far to shift the scene's center (fractions of the canvas). */
  --scene-frame:   25;    /* fallback only: how far out the overview frames when the free band is under 120 px; 14 under 768px */
  --scene-shift-x: 0.07;  /* the overview's fallback, as --scene-frame; 0 under 768px. A followed body shifts by this or
                             (--rail-w + --inset) / 2 of the canvas, whichever is more (the second, under about 2230 px wide) */
  --scene-shift-y: 0.08;  /* fallback only, when the free band is under 120 px: up, clear of the clock; -0.04 under 768px */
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
| Body name (h2) | Display | 52 / 32 px (32 in windows under 600 px tall) | 500 | UPPER, 0.06em |
| Readout value | Display | 26 / 20 px | 400 | tabular |
| Headline sentence | Body | 16 / 16 px | 400 (lead clause in --ink) | — |
| Wordmark | Body | 13 / 11 px | 500 | UPPER, 0.34em / 0.28em |
| Labels, units, dates | Mono | 11 / 11 px (never smaller) | 400 | UPPER, 0.08–0.12em |

- The clock-to-body jump is about 14x, and display weights contrast 300 against 500.
- Body text is at least 16 px on every screen. Sentences cap at 34 characters in the rail and 60–75 elsewhere.
- **Key hint** (the 3D view's keyboard focus): the words, + and − in Martian Mono 11 px; the four arrows ← → ↑ ↓ in Barlow at the same 11 px, because the mono face's fallback draws ← → at half size.
- **View buttons:** glyphs in Barlow 500, the arrows at 16 px, + and − at 20 px (Barlow draws them narrower), so the six read as one set.

## Layout
- **The scene fills the screen.** The 3D view is full-bleed on every breakpoint, and the UI is overlaid in fixed regions:
  - **Masthead** (top): wordmark left; right, `■ COMPUTED hh:mm:ss UTC · source`, then `SOUND` and `ABOUT`. The live dot, `COMPUTED` and the source name appear only on a view whose data is live: the Mars view shows only the UTC time until the raw-image feed is wired. On phones `COMPUTED` and the source name hide, and the gap between wordmark and source line is `--space-3`, so About ends on the inset at 375 px. Under 375 px wide the time hides as well (the clock below shows the same second; on the Mars view, which has no live dot, only Sound and About remain); the live dot stays. The masthead is the page's banner landmark: it's rendered before `<main>`, placed over the view like the other regions.
  - **Clock** (bottom-left, above the ruler): date line, the oversized time, then the state (`NOW` or `+12 d 04 h from now`). The time's top margin is `--space-4` minus 0.1em (the face's built-in space above the numerals) and its bottom margin `--space-3`, so the visible gaps are about 20 and 12 px at every size.
  - **Now Ruler** (bottom edge, full width): `--ruler-h` tall, `--bg-raised`, hairline top, `LAYERS` and `NOW` buttons at the right end. Hover and an open sheet underline the button's word; the color stays `--ink` (amber for `NOW` at now). Keys: ArrowRight and ArrowUp +1 day, ArrowLeft and ArrowDown −1 day, Shift for 30 days, PageUp and PageDown a year, Home returns to now; no End key, on purpose. Screen readers hear the slider as "Time shown", with the offset in words plus the shown day ("12 days 4 hours ahead, Fri 1 Jan 2027 UTC").
  - **View buttons:** a group named "View" of six square text buttons, ← → (turn 15° round the body, or the Sun in the overview), ↑ ↓ (tilt 15°), + − (zoom ×0.8 / ×1.25), the same steps as the 3D view's keys. Each square is `--space-5` with `--space-2` between, a `--bg-raised` fill and `--line` hairline, the glyph in `--ink-soft` (`--ink` on hover and focus; the focus ring goes round the square). Hit areas reach `--space-1` past each square, so neighbours' 40 px areas meet without overlapping. From 768 px up one row of six, flush with the rail's right edge, its bottom `--space-4` above the ruler (level with the clock's); on phones three rows of two at the right inset, level with the clock's bottom, right of its digits; under 360 px wide one row of six above the clock, its bottom `--space-3` over the clock's panel (short narrow windows: see Short windows). They're obstacles for labels, and inert while any sheet is open. At 320 px wide the single row sits across the only visible slice of the selected body (the band between the rail and the clock is 78 px); accepted, because no framing leaves the body clear of the row there.
  - **Selected-body rail:** right side at 768 px and up (`--rail-w`), its top pinned `--space-6` below the masthead so the readouts stay put across bodies and window heights. Always backed (see below). Top to bottom: the `SELECTED` line, ending in `MI · KM` flush right; the body name; the readouts; the photos; the actions row (`DETAILS`, then `GO TO SURFACE →` for Mars, in that order in the DOM too, so focus follows the layout at every width); the Fly-to list. The headline sentence lives in the Details sheet at every width. From 768 px up every body's rail is the same height. In windows under 800 px tall it starts `--space-4` below the masthead and hands the photos to the Details sheet, as on phones; under 660 px tall the scale note hides (the Details and About sheets end with it, as on phones); under 600 px tall, as a last resort, the rail is a scroll box that draws its own panel (same edges) and takes the short form: the kicker goes, `MI · KM` ends the name's line, the name drops to 32 px, the ledger rows tighten to `--space-1`, and the box ends `--space-3` under the readouts (or `--space-3` above the View buttons, if that's sooner), so the fold falls under them, never through Go to surface. There `MI · KM` drops its negative top margin, so its focus ring isn't clipped by the box's top edge. These thresholds keep the rail's panel `--space-3` or more above the scale note's panel. On phones it's a top block between masthead and scene: `DETAILS` ends the body name's line, right-aligned on its baseline, and the actions row is there only for Mars's `GO TO SURFACE →`. The readouts' bottom rule closes their block, and the Fly-to list follows without a rule of its own. The actions are underlined text (`--line`, 3 px offset, `--ink` on hover), never a border. The Fly-to list marks the current body with `aria-current`, in `--ink` and underlined. The rail's controls (`MI · KM`, Details, Go to surface) are each rendered once and placed by CSS grid, not by JS per breakpoint, so rotating a phone or resizing never remounts a focused control.
  - **The 3D view takes keyboard focus:** one tab stop after the Fly-to list, before the View buttons (role application, described as "3D view"). ← → turn round the body (or the Sun in the overview) by 15°, with Shift 45°; ↑ ↓ tilt by 15°; + and − zoom. Only those keys are taken, never Tab. Its focus ring outlines the free band, not the canvas edge, and shows only for keyboard focus: from 768 px up from `--space-3` below the masthead to `--space-3` above the ruler, `--space-3` in from the left edge and from the rail's panel (from the sheet's edge while a side sheet is open); on phones between the rail's band and the clock's panel, `--space-1` inside each (the ruler's own ring inset), so the selected body's brackets stay inside it. Where the band is under 180 px tall (375 × 667, 844 × 390) the frame from 768 px up also comes in to `--space-1`. Where a phone's band is under 120 px (320 × 568, phone landscape) the ring outlines the whole scene between the rail's band and the ruler, `--space-1` inside it. The frame is drawn under the planet labels, so its lines never run through a name. Inside its top-left corner, on a `--bg-raised` panel with a `--line` hairline, a mono line shows the keys (`← → ↑ ↓ TURN · + − ZOOM`, `--ink-soft`); it's drawn over the labels, so its panel covers a selection bracket rather than the reverse. The hint shows only where the band is 180 px tall or more and the screen 360 px wide or more; elsewhere the frame shows alone, and the 3D view's description and the View buttons beside it carry the keys. On phones an open sheet covers the 3D view, which is then inert (out of the tab order), like the rail and the View buttons; from 768 px up it stays focusable beside the side sheet.
- **Short windows** (560 px tall or less, e.g. phone landscape or 200% zoom): the clock shrinks to `clamp(48px, 16svh, 84px)`. On phones the rail band takes a short form: it drops its `SELECTED` line, and the name's line reads name, `MI · KM`, then `DETAILS` flush right; the readouts' padding tightens to `--space-2` and they drop their bottom rule (the band's line closes them); the band scrolls, and ends `--space-2` above the clock's panel or `--space-3` under the readouts, whichever is sooner, so on load it shows the name and readouts whole and the fold falls under them, never through Go to surface. Under 360 px wide and 640 px tall or less the phone rail takes this form too. The rail scrolls back to its top when focus leaves it, and when a body is picked other than from the keyboard inside the rail, so the selected body's name and readouts show. While more of a scrolling rail is below the fold, its bottom line (the phone band's line, or the bottom edge of the desktop short rail's panel) is in `--ink-soft` instead of `--line`; on narrow portrait phones (320 × 568) Go to surface and the Fly-to list sit below that fold. At 320 px tall the readout values are still cut, and at 268 px tall or less (320 × 256, 1280 × 1024 at 400 %) the band is too short for the name: it drops to the kicker's size (mono 11 px), so the name's line shows whole and the fold falls under it. From 269 to about 277 px tall the 32 px name shows whole with its baseline on the band's line (known gaps: a side rail would need the camera to frame the body left of it below 768 px). Under 360 px wide and 560 px tall or less the View buttons go back to three rows of two at the bottom right, beside the smaller clock, bottoms level, or, where the clock is shorter than the block (under about 350 px tall), with the block's top level with the clock panel's top, `--space-2` under the rail's band (a row of six there reached the masthead; two rows of three ran under the clock's panel). The page never scrolls.
- **Sheets:** from 768 px up a `--sheet-w` (360 px) sheet on the right, between masthead and ruler; its content ends at `--inset` from the right edge, so Close lines up under About, and its top line is the masthead band's. An open sheet there makes the rail it covers inert, and the 3D view's focus frame ends `--space-3` left of it (`--space-1` in a low band). On phones a sheet covers everything between masthead and ruler (no partial height), and the rail under it is hidden. A sheet may carry a mono kicker above its title: the Details sheet is titled with the selected body, with the kicker `DETAILS`. The About sheet ends with the non-affiliation line under the credits, set off by a `--line` hairline. On phones, and in windows under 660 px tall, the Details sheet, and the About sheet in the live sky, end with the scale note as a body-text paragraph (16 px, `--ink-soft`); the Mars surface view's About sheet leaves it out, because nothing on that view is to the sky's scale.
- **Page structure:** each view is a `<main>` with a visually hidden h1 ("Cosmoscope", "Mars surface"); the clock time is not a heading. `document.title` follows the view, and on a view change focus moves to the new view (back in the sky, to Go to surface; on Mars, to the h1). The Home headline in `docs/copy.md`, once written, replaces the sky h1's text.
- **Shift the scene, not the UI.** The renderer's view offset moves the scene's center into the free band, the space the overlays leave open. From 768 px up the band runs from the masthead down to the clock, and ends at the rail's panel on the right; on phones it runs from the rail block down to the clock (or the View buttons, where they rise above it), both edges `--space-3` past the boxes, where their panels end. A followed body is shifted to the left of the rail, by at least `(--rail-w + --inset) / 2` of the canvas from 768 px up, and framed to fit that free width; it's also centred in the band's height and framed to fit it, less the focus frame's inset (2 × (2 × `--space-1` + 2 px)), so with the scene focused its brackets clear the frame. The overview fits the whole system, out to Neptune's orbit, inside the band, `--space-4` clear of its edges, with its orbits centred in it. Where that would leave Mars's orbit under `--space-7` across (phones, short landscape windows), Mercury to Mars would merge into one blob around the Sun, so it fits Saturn's orbit instead, and Uranus and Neptune may sit outside the band. When the canvas changes size, an overview nobody has moved is framed again, and so is a followed body the visitor hasn't zoomed, easing there over the flight's curve (a cut under reduced motion); a zoomed view keeps its distance. If the band can't be measured or is under 120 px, `--scene-frame` and the shift tokens are used instead (the shift eases there during a flight). Never shrink the canvas to make room.
- **Backing over a planet.** UI floats on the sky. Where a planet's disk (4 px radius or more on screen) or Saturn's ring is behind a block of UI, that block gets a solid `--bg-raised` panel with a `--line` hairline. The rail and the scale note always have their panels, at every width, because orbit lines and stars otherwise read as rules and punctuation among the readouts and sit in the note's 11 px text. The masthead always has a full-width band, like the ruler's: a bottom hairline from 768 px up, none on phones, where the rail's panel is a full-width band joined to it (one line under the rail). Every panel uses the same inset, `--space-3`, so panel edges line up with each other; planet labels, single lines of 11 px text, use a tighter one (`--space-2` across, `--space-1` up and down). It fades in over `--dur-fast` (instantly under reduced motion). Never translucent, never blurred: frosted glass stays banned.
- **Readouts are ruled lines, not boxes.** The selected body's distance, light time and range rate, each a mono label and a value (Readout value type) with units inline in mono. From 768 px up they form a ledger in the rail: one line each, label left, value right on a shared baseline, `--line` hairlines between and around them. On phones they sit in one row of three equal columns across the rail, the last set flush right; under 360 px the three columns size to their content, first flush left and last flush right, so labels never sit a word space apart. The headline sentence is in the Details sheet at every width. Value to unit is `--space-1`, value pair to value pair (`8 MIN  43 S`) `--space-2`; units are tracked like the mono labels, with the word space in `M MI` pulled in. Values follow the time on the clock and are never amber. Miles by default; a `MI · KM` switch at the end of the rail's `SELECTED` line (in short rails, the body name's line) changes every distance on the page and is remembered (docs/plans/units.md). Its 35 px tall targets use negative margins, so the line stays 14 px tall.
- **Labels avoid the UI and the planets.** Planet labels treat overlay regions, the selection bracket and other planets' disks (the Sun's with its glow) as obstacles. They try above right, above left, below right, below left, then the same without the value, first only where no day tick crosses them, and hide rather than overlap. A label that can only sit on ticks gets the solid backing. While the 3D view has keyboard focus, the focus frame's four lines count as tick segments: a label that can only sit across one gets the solid backing, which covers the line. Only the selected body, the Sun and Earth carry a value. Tick brackets mark measured values; Earth, when not selected, carries the phrase `You are here` instead, set off with the UI's middle dot (`EARTH · YOU ARE HERE`). A label with no room for its value (mostly in crowded phone and short-landscape overviews) shows the name alone. Selected, Earth shows its distance from the Sun, like any selected body. A ringed body's bracket frames its rings. The selection brackets hide while the selected body's centre is under a UI panel (the body is hidden there; its brackets would only poke past the panel's edge). Labels are recomputed only when the camera, canvas, body positions, day ticks, overlay boxes, store state or the wall-clock second change, and tick avoidance uses exact screen segments rather than sampled points.
- **Mars surface (v0):** the same grammar as the live sky: terrain behind, sol clock bottom-left, a photo strip in the ruler's place, the photo rail on the right. The back link sits `--space-3` under the masthead's band; on phones the photo rail starts `--space-6` under the masthead. From 768 px up, in windows over 560 px tall, the terrain placeholder centres above the sol clock. In windows 560 px tall or less the strip is 64 px and shows only its label, the photo rail sits on the right at every width (`min(--rail-w, 50vw - 1.5 × --inset)`) and scrolls above the strip, and the sol clock fills the left.
- Spacing comes only from the scale. Overlay insets: `--space-5` at 768 px and up, `--space-4` below.
- No cards. Separate with hairline rules (`--line`), space and type. If text sits over a busy part of the scene, back it with `--bg-raised`, square-cornered.
- Radius is 0 everywhere: buttons, inputs, panels, photos. No pills.
- Breakpoints: 375, 768, 1024, 1440. Check each one.

## Color rules
- **Amber means now, and nothing else:** the live clock, the NOW button, the `■` live dot, and the ruler needle while at now; and today's tick on the ruler, which marks this moment (at now the needle is that mark, so the tick isn't drawn under it). When the visitor scrubs away from now, the clock, dot and needle turn `--ink`, today's tick stays amber where now is, and tapping NOW turns it all amber again. Selection, hover and focus are never amber.
- Selection uses `--ink`: corner brackets around the body and its label in `--ink`, with other labels in `--ink-soft`.
- Focus ring: 2 px `--ink` outline, 3 px offset. Controls flush with a screen edge or a panel's line draw it inside their hit area (-4 px offset): the ruler and its buttons, and the `MI · KM` buttons, so it stays inside the rail's panel. Buttons whose hit area is padded past what you see draw it round the words or the square, not the hit area, so it never crosses the next row: Motion in the Layers sheet, the View buttons. The 3D view's ring is a 2 px `--ink` frame round the free band (see Layout), because its own edges are under the masthead, rail and ruler.
- Text on an amber fill uses `--accent-ink`, never gray or black.
- `--ink-faint` is never used for text.
- Contrast: body at least 4.5:1 and large at least 3:1 (all current text tokens pass on `--bg` and `--bg-raised`; see the ratios above).

## 3D rendering
The owner's requirement: realistic and high quality. The scene is the art.
- **Bodies:** real surface maps. Globes face the way they really do: Earth by apparent sidereal time about its true pole and equinox of date, so its day side matches the real clock; the others by the IAU rotation model (pole and prime meridian W, Archinal et al.) via astronomy-engine. Venus's map is its cloud deck, which turns retrograde in about 4 days at an arbitrary phase. Jupiter and Saturn are flattened (6.5% and 9.8%). Earth's map is the Blue Marble for the month on the clock; close up, a new month's map loads only after the clock has rested for 1 s, and the previous month's shows until then. Relief from elevation data on Earth, Mars and Mercury (exaggerated ×3 on Mars and ×1.5 on Mercury, whose sharper elevation model needs less; credited as such), faded out over the last 3° around each pole. Earth: sun glint on open water only, cloud shadows, city lights only on the night side, under the clouds. Thin air shells sized to each atmosphere (Venus, Earth, Mars, Uranus, Neptune), blue at the limb with a narrow warm band at the terminator. Saturn's rings in its equatorial plane; the rings shadow the globe and the globe shadows the rings.
- **Light:** the Sun is the only light, computed in each body's shader as parallel sunlight (irradiance 1.02). Rocky bodies use Lommel–Seeliger shading (bright to the limb, like real photos), gas giants Minnaert limb darkening, the Sun Eddington limb darkening. Ambient 0.006, so night sides stay dark. ACES filmic tone mapping at exposure 1.05, 4× multisampling (2× at device pixel ratio 2).
- **Bloom:** only the Sun gets it (HDR color, bloom threshold 0.92, strength 0.12, easing to 0.05 at the Sun's zoom limit; see Living surfaces). Nothing in the UI glows.
- **Living surfaces:** the Sun is an orange white-light photosphere: rounded, moving convection cells with soft darker lanes, in three sizes that each fade in only once the disk is big enough on screen to resolve them (all much larger and faster than real granules), strongest at the disk's centre and gone at the limb, under Eddington limb darkening. The two finer cell layers search 8 neighbouring cells instead of 27. Cell centres move on per-cell ellipses with no per-cell trig. Each finer layer wanders as far as its 8-cell search stays exact: 0.25 for the fine layer, which reads only the nearest centre, and 0.2 for the finest. The fine layer is also bent by the shared wobble, so its cells don't fall into rows. Its map keeps only a faint trace of large-scale mottling (its own colour and bright patches clipped to a hot spot); the trace is a shift in hue at constant luminance, so it never changes the bloom. A camera stops down close to the Sun, so its brightness eases from 3.1 at 10 radii and beyond (or twice its zoom limit, if that is farther) to 1.3 at its zoom limit, and bloom from 0.12 to 0.05 with it; it keeps its contrast instead of clipping to white. Far out, the middle of the disk sits well above the bloom threshold, not on it, so the halo stays the same size as the Sun turns or the clock is scrubbed. The corona has a few broad streamers along the Sun's equator and short faint plumes at the poles, as in eclipse photos, turning slowly: warm at the limb, pearl further out. Close up it dims and hugs the visible limb so the sky behind the UI stays dark. Its glow starts just under the limb, so no dark seam shows at the disk's edge. Labels keep clear of its glow, and the label backing treats the glow as part of the Sun, the Sun's own label included. Earth's clouds drift slowly east (0.003 rad/s, one turn in about 35 minutes) and change shape as they go; only thick cloud casts a shadow, and it follows. A faint blue in-scatter keeps the sunlit ocean from reading black. Jupiter's bands churn (the map warped by slowly changing noise, mostly along the bands); Saturn's are too soft to show it, so they don't. When the Sun is behind a planet with air, a thin warm ring lights the limb, brightest on the Sun's side; at dusk the air itself turns warm. All of it runs on one shared clock of real seconds, sped up, that only ever moves smoothly: it pauses while the tab is hidden and never wraps. It is not real time; the About sheet says so. Ground rotation and positions stay on the real clock.
- **Sky:** a galactic star map rotated into the ecliptic frame with the J2000 matrix, centered on the camera so stars sit at infinity. After tone mapping, every pixel is lifted to at least `--bg`, so the empty sky is the page's warm near-black, never `#000`.
- **Motif in the scene:** orbit hairlines in `--scene-orbit`, and day ticks in `--scene-tick` for 30 days either side of the shown day (longer every 10th day). Ticks within 1.8 radii of the body are left out: the body marks today, and ticks bunched on an enlarged disk read as rings. A body's own orbit and ticks hide when the camera is within 30 radii of it.
- **Honest scale:** distances use a square-root scale and planet sizes are enlarged. Say so in the scale note (bottom-right at 768 px and up, above the View buttons, on a panel the rail's width that shares its left and right edges and ends `--space-3` above them; on phones and in windows under 660 px tall, the last paragraph of the Details sheet and of the live sky's About sheet).
- **Textures:** KTX2 (ETC1S color, UASTC normals), built by `npm run textures`. 1k maps for every body in the overview; the body the camera has flown to and the one before it load the largest tier the device takes (the opening overview's default selection stays at 1k until a flight goes to it): 8k where the GPU allows 8192 px textures and the device reports 4 GB of memory or more, otherwise 4k, which browsers that don't report memory (Safari, Firefox) get. Picking the Sun doesn't count; its maps follow the camera's distance (see Phone budget). Jupiter, Saturn and Venus top out at 4k, Uranus and Neptune at 2k (no better maps exist). The Sun stays at 1k: its surface is drawn in the shader and its map is only a faint mottling, so at its closest view the 1k and 4k maps render the same (checked at 1x and 2x pixel ratio). Credit every source in the about sheet.
- **Zoom limit:** the camera may come no closer than the distance where the loaded map still gives one texel per device pixel at the disk's center. The Sun's surface is drawn, not mapped, so its limit is the distance at which its whole disk, centred in the free band, still fits the band's shorter side, `--space-4` clear of its edges. That depends on the screen and, on phones, on the rail's height (which changes with the selected body). Measured: from 768 px up about 5.3 radii at 1440 × 900 to 7.4 at 768 × 1024 (11.6 at 844 × 390); on phones 7.7 at 375 × 812 with the Sun selected, up to about 16.6 at 320 × 568. Closing in, the Sun eases to the band's centre. Its close-up exposure and bloom are set for that distance.
- **Phone budget:** pixel ratio capped at 2. A guard renders the scene at a pixel ratio of at most 1.5 while the Sun's disk covers the whole frame (the canvas stays at its own ratio; the composer upsamples); the Sun's zoom limit now keeps its disk inside the free band, so the guard shouldn't trigger. The composer follows the canvas's ratio, not `window.devicePixelRatio`, and is sized in whole device pixels, floor(css size × ratio), like the canvas. 64×32-segment spheres (surface, cloud deck, air shell) except the body the camera follows: 256×128 surface and clouds, 128×64 air shell. The body before it keeps its large maps on 64×32 spheres. The Sun is never flown to: it gets the 256×128 sphere only while the camera is close enough that its 1k map would show texels (its map stays 1k) (about 14 to 27 Sun radii, depending on screen height) and the Sun is in view, and drops back a little farther out. Bloom at half resolution.

## Motion
- **One page-load reveal**, once the scene's maps are in (the page waits for them at most 4 s): the canvas fades in from `--bg` over `--dur-reveal` with the Sun alone; the orbits, planets and planet labels fade in over `--dur-reveal` from half way through it; then the clock, the rail, and the ruler with the View buttons each fade in over `--dur-reveal`, starting at `--dur-reveal` and `--dur-fast` apart. Orbits load with the bodies, so no line shows before its planet. Nothing else animates in. Held UI is hidden (visibility, not only opacity) until its own fade starts, so it's out of the tab order and hit testing while the scene loads and through its delay. On a return from the Mars view, focus moves to Go to surface as soon as the rail can take it. Where the reveal doesn't run (the system setting or the Motion switch) everything shows at once.
- **Camera flights:** `--dur-flight` with cubic ease-out, read at runtime, so changing the token changes the flight. The camera keeps following the selected body as time moves.
- **The clock ticks:** digits swap each second in place, with no roll or fade.
- **Ruler:** dragging moves time directly under the finger, continuously, with no snapping except to now: a drag that ends within one ruler pixel of now snaps to now. Tap or click a spot on the ruler to move the needle by whole days to the tapped day (under 6 px of travel counts as a tap; a tap within half a day-tick of the needle changes nothing). One pointer at a time: a second finger is ignored. A month label never crosses the needle: it moves to the left of its tick if there's room, `--space-1` clear, and is left out otherwise.
- **Hover** changes color or underline only, never scale. Hover styles apply only under `(hover: hover)`, so a tap on touch never leaves a control looking on or selected.
- No bounce or elastic easing. No scrolljacking.
- **Surface motion:** see Living surfaces under 3D rendering. Slow and continuous, never pulsing.
- **`prefers-reduced-motion`, or Motion off:** the Motion switch, first in the Layers sheet and remembered, does exactly what the system setting does; while the system asks for reduced motion it wins (the switch reads off and can't be used). Either way: the reveal is instant, camera flights become cuts, clouds (Earth's deck, Venus's cloud map) stop drifting, and the living surfaces freeze (one still frame); where each globe faces still follows the displayed time, like positions. The scene renders on demand: once a second as the clock moves, and on input, a selection, a scrub or a resize. It stops rendering a static frame 60 times a second. The clock still ticks, because it's data, not decoration. Camera damping is off, so a view step lands at once, and a flight under way when motion stops becomes a cut. Turning motion back on carries on from the still frame, and never replays the reveal.

## Sound (owner's choice, kept after a listen 2026-12-15)
- **Off by default.** The masthead switch turns it on; the choice is remembered, and a remembered "on" waits for the visit's first click, tap or key press (browsers block audio before one). Silent in a background tab.
- **One loop per body**, designed for Cosmoscope and synthesized in the browser (`src/audio/recipes.ts`): the Sun burning, Mercury's hot rock ticking, Venus's thunder and acid drizzle, Earth's crowd, laughter, fairground waltz and birds, Mars's wind and sand, Jupiter's storm, lightning and radio whistlers, Saturn's ice chimes, Uranus's cold chord, Neptune's howling wind. All loops are levelled to the same loudness.
- **Fly-in:** a whoosh, then the new loop crossfades in over 1.2 s.

## Signature
- **The one idea:** Everything is where it is right now.
- **Signature feature:** the Now Ruler (see `docs/brief.md`, `docs/idea.md`).
- **Repeated motif:** graduation ticks, one per day. They appear on orbits in the scene, as the Now Ruler, as tick brackets around measured label values (`┤ … ├`), and in the selection corner brackets. One display moment: the clock's seconds tick with the ruler.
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
