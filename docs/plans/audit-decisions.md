# Plan: the seven open choices from the 2026-12-20 audit

The audit (commit b1cfe1a) left seven items for the owner. The owner said "continue making better, improve UI" on 2026-12-20, which this plan takes as approval of the recommended answer for each. Each one is small and stays inside the existing layout and tokens.

## Goal
Remove the last places where the screen misleads or hides something: planets framed behind panels, a scale that's never explained on phones, a Sun view with no edge, a missing non-affiliation line, a label with no measurement, and a reveal that doesn't match DESIGN.md.

## Approach
1. **Overview framing (audit item 2).** The overview fits the whole system (to Neptune's orbit) inside the free band, the same band CameraRig uses to frame a selected body. From 768 px up that's between the masthead and the clock top, left of the rail. On phones it's between the rail band and the clock. The overview is no longer sized from the whole canvas. `--scene-frame` stays the fallback when the band is under 120 px.
2. **Scale note on phones (item 19).** The existing note, "Heliocentric, ecliptic plane. Distances on a square-root scale; planet sizes enlarged.", goes into copy.md as written. On phones it shows as the last paragraph of the Details sheet and of the About sheet. No new wording.
3. **Closest Sun view (item 32).** The Sun's zoom limit becomes the distance at which its whole disk still fits inside the free band's shorter side (computed, not a fixed number of radii; expected about 2.2 to 2.5 radii). Bloom and exposure easing keep their end points, moved to the new limit.
4. **Non-affiliation line (item 36).** "Not affiliated with or endorsed by NASA." (copy.md) is shown in the About sheet, under the credits. copy.md's "in the footer" becomes "in the About sheet", because the layout has no footer.
5. **Earth's label (item 37).** When Earth is selected, its label shows its measured distance from the Sun, like every other selected body. When Earth isn't selected, "You are here" stays, but without the tick brackets, which are kept for measured values. copy.md records the phrase.
6. **Reveal (item 38).** It follows DESIGN.md: the Sun first, then orbits and planets, then the UI. The stagger uses motion tokens instead of literal 120 ms and 300 ms, and orbits sit in the same Suspense boundary as the bodies, so lines never appear before their planets. Under reduced motion, or with the page's motion switch off, everything shows at once.
7. **The Sun's texture size (item 59).** Compare the 1k, 2k and 4k Sun maps at the closest view. If 2k (or 1k) reads the same, cap the Sun's tier there in `LOOKS`, and update DESIGN.md's texture line.

## Files touched
- `src/scene/CameraRig.tsx`, `src/scene/Scene.tsx`, `src/scene/Body.tsx`, `src/scene/looks.ts`, `src/scene/LabelUpdater.tsx`, `src/scene/scene.css`, `src/styles/base.css`
- `src/views/LiveSky.tsx`, `src/views/live.css`
- `docs/copy.md`, `docs/DESIGN.md`

## Risks / open questions
- Fitting Neptune's orbit inside the phone band makes the inner planets small. Check 375 × 667 and 375 × 812. If Mercury to Mars merge, fit to Saturn on phones and note it.
- The Sun's new limit changes how close the bloom easing gets. Check that bloom still ends at its close value.

## Done when
- [ ] Screenshots at 375 / 768 / 1440, plus 1024 × 600 and 1280 × 720, of the overview, Earth selected and the Sun at its zoom limit, reviewed and flaws fixed
- [ ] Every planet in the overview sits inside the free band, not under a panel
- [ ] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [ ] copy.md and DESIGN.md match what's on screen

## Status
Approved 2026-12-20 with the answers above.
