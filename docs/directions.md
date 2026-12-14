# Design directions (step 2)

Ordered from **most** to **least** expected. Every direction has to serve the one idea (*Everything is where it is right now*), the signature feature (the Now Ruler) and the motif (graduation ticks, one tick per day). Reference: SpaceX UI, borrowing its type, color and texture, not its layout.

All fonts are open-licensed (SIL OFL).

---

## 1. Neon HUD (most expected)
**Concept:** a sci-fi cockpit. Glowing cyan readouts float on frosted-glass panels over a nebula.
- **Type:** Orbitron (display) + Exo 2 (body). The reason is "looks like space", which is no reason at all.
- **Palette:** bg `oklch(16% 0.04 265)` · glass panel `oklch(25% 0.05 265 / 0.5)` · cyan `oklch(82% 0.14 200)` · violet `oklch(65% 0.2 290)`, with glow on everything.
- **Layout:** the 3D scene fills the screen with glass panels in all four corners and a radial menu.
- **Motif:** ticks become glowing HUD gauges, which turns them into decoration instead of time.

## 2. Black and white SpaceX
**Concept:** the reference copied straight: black, white uppercase, nothing else.
- **Type:** D-DIN (display, wide-tracked uppercase, close to the reference) + Inter (body). It matches the reference, but Inter is there by reflex.
- **Palette:** bg `oklch(13% 0.005 250)` · text `oklch(97% 0 0)` · soft `oklch(70% 0.01 250)` · line `oklch(35% 0.01 250)`. No accent.
- **Layout:** 3D scene full-bleed, a top nav bar, a left label column, and the ruler as a plain white line.
- **Motif:** white hairline ticks. With no accent, nothing on screen says "now", so the one idea has no visual home.

## 3. The Almanac
**Concept:** the printed astronomical almanac (the *American Ephemeris and Nautical Almanac*, US Naval Observatory), where positions are tabulated day by day. A light, typeset instrument panel wraps one dark window onto space.
- **Type:** Source Serif 4 (display and body; optical sizes and tabular lining figures, like set almanac tables) + Commit Mono (labels and data columns; neutral, with fixed-width digits).
- **Palette:** cool chart paper `oklch(95% 0.008 230)` (deliberately not cream) · ink `oklch(20% 0.02 240)` · rule `oklch(80% 0.01 230)` · signal red `oklch(58% 0.19 28)` for "now" only · space viewport `oklch(14% 0.01 240)`.
- **Layout:** asymmetric. The 3D viewport takes about 70% of the width, with a typeset paper rail on the right holding the selected body's live position table (RA, Dec, distance, light time), one row per day. On mobile the rail becomes a bottom sheet.
- **Motif:** the rail's table rows are the ticks. Each row is a day, and the red row is today. The Now Ruler is the same table turned sideways.

## 4. Countdown Clock
**Concept:** the Kennedy Space Center press-site countdown clock: huge flat numerals that everyone watches, because time is the event. Here the clock never stops at zero; it just reads *now*.
- **Type:** Barlow Condensed (display, a DIN-like signage grotesque; condensed so the UTC time can run huge across the screen; tabular figures) + Barlow (body) + Martian Mono (small system labels: `┤ 158.5 M km ├`, `■ LIVE`).
- **Palette:** clock-housing black `oklch(14% 0.01 60)` (warm-tinted, not pure black) · text `oklch(93% 0.01 80)` · soft `oklch(68% 0.01 70)` · line `oklch(32% 0.01 60)` · sodium amber `oklch(80% 0.16 75)` for **now** only: the live time, the NOW button and today's tick.
- **Layout:** the 3D scene fills the screen. The current UTC time is the biggest type on it, bottom-left, oversized, with the Now Ruler running under it. Labels hang off bodies on leader lines. When you scrub, the big clock turns from amber to white, because it's no longer now. Tapping NOW turns it amber again.
- **Motif:** ticks run everywhere: the ruler, orbit day-ticks and label brackets. The clock's seconds tick in sync with the ruler.
- **Keeps from the reference:** SpaceX's black canvas, wide-tracked uppercase and hairlines, plus a reason for them (the clock).

## 5. Glass Plate (least expected)
**Concept:** Harvard College Observatory's glass photographic plates. Each one records where everything was at one moment, with the sky as a negative (black dots on clear glass) and ink annotations written straight onto the glass. Cosmoscope is a live plate.
- **Type:** Archivo (display, set in its expanded width for headings and condensed for data; a grotesque with a width axis) + Courier Prime (labels, after the typed envelope labels the plates were filed in).
- **Palette:** glass `oklch(93% 0.006 210)` · emulsion `oklch(18% 0.01 210)` for bodies and orbits · fog `oklch(82% 0.008 210)` · plate-ink red `oklch(55% 0.17 25)` for annotations and "now".
- **Layout:** a light 3D scene, with space as a negative: dark planets and orbit lines on pale glass, and no starfield glow. Annotations are drawn in red ink straight onto the scene (circles, arrows, typed tags). Photos stay in true color, set into the plate like prints. A "Positive" toggle inverts the scene to a normal dark sky.
- **Motif:** ticks are red ink graduations scratched along each orbit, like plate measurements. The Now Ruler is the plate's edge scale.
- **Risk:** the planet textures would need recoloring for the negative view, and nobody has seen a space app look like this. That's both the appeal and the risk.

---

## Which are AI-default territory
- **1. Neon HUD** is the category default. Almost every space app and template looks like this, and it uses several items from DESIGN.md's lists together: glow on dark, glassmorphism, near-violet color, and a font picked for looking "spacey". Drop it.
- **2. Black and white SpaceX** is the 2024–26 "premium dark minimal" default, and it's also a straight copy of the reference. It has no accent and no idea, so "right now" never shows on screen. Drop it, and carry its best parts (black, tracked uppercase, hairlines) into direction 4, where they have a reason.

**Shortlist for step 3 (prototypes):** 3 The Almanac · 4 Countdown Clock · 5 Glass Plate.

---

## Step 3: prototype notes (2026-12-14)
- Prototype: `prototype/` (Vite + three.js + astronomy-engine). Run `sh prototype/fetch-textures.sh`, then `npm run dev` in `prototype/`, and open `?variant=a|b|c`. Add `&focus=Earth` (or any planet) to open close to it.
- The owner asked for a **realistic, high-quality 3D scene**. All three variants now share it. That works against **C Glass Plate**: its main idea is the negative, with flat dark planets, and realistic rendering only appears behind its Positive toggle.
- Known leftovers (prototype only): labels can overlap the Sun's glow on phones. Planet rotation phase is real only for Earth.
