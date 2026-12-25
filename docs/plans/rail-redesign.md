# Plan: a shorter rail (and three redesign ideas weighed)

Known issue #6, carried over from the previous review and listed again in the 2026-12-20 audit (item 44). It proposed three changes to the selected-body rail: day ticks along the rail's edge, one readout moved into the clock face, and the Fly-to list drawn as a distance scale. This plan weighs each against DESIGN.md and the brief, then recommends a smaller change that fixes what the ideas were meant to fix: the rail is too tall.

## Goal
The rail answers supporting action 3, "look up any body: how far away it is right now", and its Fly-to list is the surest way to do the one action on a phone, where planets are small to tap. It should do both in less height, so that:
- the scene, which is the one action, gets more of the screen (on phones the planet now has 183 px between the rail band and the clock at 375 × 667), and
- short windows stop needing their own overrides.

## Where the height goes (measured 2026-12-20, `/?body=Mars`)

| | 1440 × 900 | 1024 × 600 | 375 × 667 (phone band) |
|---|---|---|---|
| `SELECTED` label | 14 | 14 | 14 |
| Body name | 52 | 52 | 32 |
| Headline sentence (placeholder) | 75 | 75 | in the Details sheet |
| Readouts | 131 | 131 | 67 |
| Photos (placeholder) | 96 | in the Details sheet | in the Details sheet |
| Actions row | 30 | 65 (wraps to two lines) | 30 |
| Fly-to list | 67 | 67 | 54 |
| Gaps | 6 × 12 | 5 × 12 | 4 × 8, plus padding |
| **Rail** | **116–653 (537)** | **84–548 (464)** | **48–286 (238), band to 298** |

The problems this causes, all from the same audit:
- **#0 (high):** at 1024 × 600 the rail ends at 548 and the ruler starts at 536. Jupiter to Neptune in the Fly-to list sit under the ruler, and a click on Saturn opens Layers.
- **#1 (high):** under 560 px tall the rail, clock and ruler are clipped.
- **#3, #4 (medium):** on phones the band takes 298 of 667 px, the planet is framed behind it, and the band isn't always backed.
- **#30 (low):** the scale note collides with the rail's bottom under WCAG text spacing.

Each of these is being fixed now within the current layout. A shorter rail would let some of those fixes go again: the short-window overrides, and the hide rules at 640 px tall.

## The three ideas, weighed

### A. Day ticks along the rail's edge
A graduation instead of the panel's left hairline.
- **Against:** DESIGN.md's motif is "graduation ticks, one per day", and idea.md says "one tick is one unit of time". Ticks on a panel edge would count nothing, which turns the motif into ornament. It would also compete with the Now Ruler, the signature and the one graduation laid flat as a control. A ticked edge next to the readouts also brings back the problem the always-on backing solved: lines that read as rules among the numbers.
- **Height saved:** none.
- **The version with meaning** would be a new readout, not a border: 61 ticks for ±30 days, each as long as the body's distance from Earth that day, today's tick amber (DESIGN.md allows amber for today's tick). Down a 450 px rail that's about 7 px a day. It would show "the planets move every day, by amounts you can measure" (idea.md claim 3), but it's a feature with its own risks (a busy edge, a second time scale beside the ruler), so it needs its own plan.
- **Recommendation:** not as decoration. The data version only if the owner wants it, planned separately.

### B. One readout in the clock face
Light time is the only candidate: it's a time, and "the Sun you see is 8 minutes old" (idea.md claim 2) is a clock-face thought.
- **For:** at 768 px and up the ledger loses a line (about 44 px).
- **Against:**
  - The clock is the time for everything on screen, and light time belongs to one body.
  - The clock's state line is amber at now, and readout values are never amber, so the line would mix the two.
  - While scrubbing, that line already holds `+12 d 04 h from now`.
  - The clock would grow a line (about 19 px) out of the scene's free band.
  - It splits the instrument row, which `instrument-row.md` made one ledger on purpose.
  - On phones the readouts are one row, so nothing gets shorter there.
- **Recommendation:** not now. Come back to it with the Light Delay layer (idea.md, proof 2), whose counter, "Left Mars 8 min 49 s ago", needs a home. The clock face could be that home.

### C. The Fly-to list as a distance scale
Names placed along a line at each body's distance from the Sun.
- **On the scene's own square-root scale** across the rail's 280 px, with the Sun at 0: Mercury 32, Venus 43, Earth 51, Mars 63, Jupiter 117, Saturn 158, Uranus 224, Neptune 280. On a 335 px phone: 38, 52, 61, 75, 139, 189, 268, 335.
- **The inner four fall within 31 px.** Their names are 40–70 px wide in 11 px mono, and each needs a 24 px target (WCAG 2.5.8). So the names can't sit at their ticks. They'd need leader lines out to a row of names, and the nine names in one row need about 500 px, so the row still wraps. That's two or three lines, as tall as today's 67 px or taller.
- **It also mixes two distances in one panel:** the scale would be from the Sun, and the readouts above it are from Earth.
- **Recommendation:** drop it. The list's order (Sun outward) already says the order, and the scene shows the spacing.

**Verdict:** none of the three fixes the height. B saves one ledger line at 768 px and up, at the clock's cost. A and C save nothing.

## Approach (recommended): a rail diet
Three changes. They use only existing parts and tokens, add no new pattern, and take the rail back towards "quiet" (the brief's "not this: a cluttered data dashboard").

1. **The headline sentence leaves the rail at every width.** It lives in the Details sheet, as it already does on phones. It says the readouts' numbers again in words, and the readouts are the instrument. The Details button then shows at every width: from 768 px up it shares the actions row with Go to surface, or stands alone there. Saves 87 px (75 + one gap) from 768 px up.
2. **`MI · KM` moves to the end of the `SELECTED` line**, flush right, at every width. That line exists for every body, so the actions row can't wrap: `GO TO SURFACE →` and `DETAILS` measure 144 + 20 + 66 = 230 px of 280. Saves 35 px wherever the row wrapped (1024 × 600 with Mars). The `.units` negative margins keep its larger hit area from making the line taller.
3. **On phones, Details joins the body name's line**, right-aligned on its baseline. The actions row is then gone for every body but Mars, whose `GO TO SURFACE →` keeps it. Saves 38 px (30 + one gap) on phones.

**What it does to the measured cases**

| Case | Now | After | Effect |
|---|---|---|---|
| 1440 × 900 | rail ends 653 | 566 | 207 px clear of the scale note (773), and still clear under WCAG text spacing (#30) |
| 1024 × 600, Mars | ends 548, ruler at 536 | 426 | 110 px clear of the ruler, and 58 px above the view buttons in `scene-controls.md` (row top 484); the clock panel near-miss is gone (#0) |
| 1280 × 720, Mars | ends 548 (same rules as 1024 × 600) | 426 | clear of the scale note and the view buttons (row top 604) |
| 375 × 667 | band to 298 | about 260 | the planet's free band grows from 183 to about 221 px, about 21% (#3) |
| 844 × 390 | rail would end about 426, ruler at 326 | still over | #1 still needs its own fix (a scrolling rail, a smaller clock) |

The photos stay in the rail from 768 px up in tall windows and still go to the Details sheet in short ones. Nothing about the readouts changes.

## Files touched
- `src/ui/BodyRail.tsx`: drop `.ph-headline`; `UnitsSwitch` into the `SELECTED` line; Details always rendered.
- `src/views/LiveSky.tsx`: the Details sheet's headline is no longer phone-only.
- `src/views/live.css`: the `SELECTED` line as a flex row; the actions row rules. On phones, Details on the name line. The short-window blocks get simpler: the 760 px block keeps only the higher top and the hidden photos.
- `docs/DESIGN.md`: Layout (what the rail holds, the short-window sentence) and Readouts (where the units switch sits).
- `docs/plans/units.md`: a note that the switch moved.

## Risks / open questions
For the owner:
- **The headline sentence in Details only?** It's the brief's voice ("Mars is [distance] miles away. Its light left [N] minutes ago."). Without it, the rail is numbers only from 768 px up, as it already is on phones. I recommend yes: the curious visitor "wants to look around, not read", and the sentence is one tap away. The alternative keeps it and moves the photos out of the rail at every width instead (saves 108 px, but the rail loses its only image).
- **`MI · KM` on the `SELECTED` line, or on the Fly-to list's top rule** (the audit's other suggestion)? The `SELECTED` line keeps it near the readouts it changes and is the same on every width. I recommend the `SELECTED` line.
- **Day ticks with data** (idea A's meaningful version): worth its own plan?
- **Light time in the clock face** (idea B): park it until the Light Delay layer?
- **Distance scale** (idea C): drop?

Risks:
- With the units switch at the top, a visitor reading down meets it two lines before the numbers it changes. Check on the screenshots that `MI` / `KM` still reads as belonging to the readouts.
- The audit fixes for #0, #1, #4, #5 and #30 are landing now. This plan has to be re-measured on top of them before any code.
- On phones, Details on the name line has to fit the longest name (`MERCURY`, 32 px display) plus `DETAILS` in 335 px, and in 280 px at 320 wide. Estimated 150 + 20 + 66 px, so it fits, but it needs measuring.

## Done when
- [ ] Screenshots at 375 / 768 / 1440 plus 1024 × 600, 1280 × 720 and 844 × 390, with Mars (Go to surface), Mercury (longest name), Saturn and the Sun, reviewed and flaws fixed
- [x] At every size: the rail's bottom plus `--space-3` sits above the clock panel, the scale note, the view buttons (if built) and the ruler (measured 2026-12-20 with Mars, the tallest rail, at 1440 × 900, 1280 × 720, 1024 × 600, 768 × 1024, 844 × 390, 375 × 812, 375 × 667 and 320 × 568, and with the Sun on phones)
- [x] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye (1440 × 900, 375 × 812, 320 × 568)
- [x] The units switch, Details and Go to surface work by keyboard, with focus visible and targets at least 24 px (all native buttons or links, in tab order; `:focus-visible` rings checked; targets 35, 29 and 29 px tall at 1440 × 900)
- [x] DESIGN.md Layout and Readouts lines updated to match

## Status
Approved 2026-12-20 ("continue making better, improve UI"), with the recommended answers:
- The headline sentence lives in the Details sheet only.
- `MI · KM` sits at the end of the `SELECTED` line.
- Idea A (day ticks with data) is not built; it would need its own plan. Idea B (light time in the clock face) was parked until the Light Delay layer, which uses the clock's bottom line for its counter during a crossing (`light-delay.md`). Idea C (distance scale) is dropped.
Re-measure on top of the audit fixes (commit b1cfe1a) before changing anything.

**Built 2026-12-20.** Shipped: the headline sentence is in the Details sheet only, at every width; `MI · KM` ends the `SELECTED` line; Details shows at every width, first in the actions row from 768 px up (then Go to surface for Mars) and on the name's line on phones; each control is rendered once and placed by CSS grid. Short windows were reworked on top: from 768 px up the rail drops its photos under 800 px tall, the scale note hides under 660 px, and under 600 px the rail is a scroll box in a short form (no kicker, `MI · KM` on the name's line, 32 px name) ending `--space-3` under the readouts; on phones 560 px tall or less (and under 360 px wide, 640 px tall or less) the name's line reads name, `MI · KM`, `DETAILS`. Measured with Mars: the rail ends at 565 at 1440 × 900 and at 425 at 1280 × 720 and 1024 × 600, as planned; 844 × 390 is fixed by the scroll box (72 to 246, View buttons at 274). Not as planned: on phones Mars's rail still ends at 286 (band to 298), because Go to surface keeps its own row; every other body's ends at 249. Not built, as decided: ideas A, B and C. Open: the screenshot box above (Mercury and Saturn not re-shot by the docs pass).
