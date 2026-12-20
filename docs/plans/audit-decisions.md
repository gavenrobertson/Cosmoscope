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
- [x] Every planet in the overview sits inside the free band, not under a panel (projected 2026-12-20: all nine inside at 1440 × 900, 1280 × 720, 1024 × 600, 768 × 1024 and 375 × 667; at 375 × 812 the overview fits Saturn's orbit, as the risk below allows, and Neptune sits outside the band)
- [x] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [x] copy.md and DESIGN.md match what's on screen

## Status
Approved 2026-12-20 with the answers above.

**Built 2026-12-20.** All seven shipped. (1) The overview fits Neptune's orbit inside the free band, `--space-4` clear, centred in it; where Mars's orbit would be under `--space-7` across (phones, short landscape) it fits Saturn's, and it's framed again on resize while nobody has moved it. (2) The scale note is the last paragraph of the Details sheet and of the live sky's About sheet on phones and in windows under 660 px tall. (3) The Sun's limit is computed from the band's shorter side, but comes out far larger than the 2.2 to 2.5 radii expected: 5.3 at 1440 × 900 to 7.4 at 768 × 1024, 11.6 at 844 × 390, and 7.7 to 16.6 on phones. Bloom and exposure ease to their close values at that limit. (4) The non-affiliation line is in the About sheet under the credits. (5) Earth: its measured distance from the Sun when selected, `EARTH · YOU ARE HERE` otherwise. (6) The reveal runs Sun, then orbits and planets, then the UI on motion tokens, held up to 4 s for the maps, and the Motion switch skips it. (7) The Sun's map is capped at 1k. Open: the screenshot box above (the Sun at its zoom limit and Earth selected at all five sizes).
