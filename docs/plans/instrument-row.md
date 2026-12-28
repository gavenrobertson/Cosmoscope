# Plan: Readouts as an instrument row

## Goal
Answer "how far away is it right now?" for the selected body in one glance, as real numbers rather than a box. This serves the brief's supporting action 3 ("look up any body: how far away it is right now") and its one idea, "everything is where it is right now": three live figures for this second, which recompute as the visitor scrubs the Now Ruler.

It replaces the `[ READOUTS × 3 ]` placeholder box. The render audit flagged the rail's three stacked boxes as its most generic section, and this is the first one to go.

## Approach

**What it shows.** Three cells, each with a mono label above a display-face value:

| Selected body | Cell 1 | Cell 2 | Cell 3 |
|---|---|---|---|
| Any planet | `FROM EARTH` · `157.1` `M KM` | `LIGHT TIME` · `8 m 44 s` | `RECEDING` · `12.3` `KM/S` |
| The Sun | `FROM EARTH` · `147.2` `M KM` | `LIGHT TIME` · `8 m 11 s` | `CLOSING` · `0.1` `KM/S` |
| Earth | `FROM SUN` · `147.2` `M KM` | `LIGHT TIME` · `8 m 11 s` | `CLOSING` · `0.1` `KM/S` |

(Example figures only. Every value comes from `readout()` in `src/lib/astro.ts`, which already returns distance, light seconds and range rate.)

- **Distance:** the same short form as the scene labels (`157.1 M KM`, `1.36 B KM`), so the rail and the `┤ 157.1 M KM ├` label on the planet read as one number.
- **Light time:** `8 m 44 s` under an hour, `1 h 19 m` from an hour up (Saturn is about 79 minutes, Neptune about 4 hours).
- **Rate:** the label is `CLOSING` or `RECEDING` from the sign. The value has one decimal, or two when it's under 1 km/s, so Earth's slow drift doesn't read `0.0`.

**Layout and tokens.**
- One band between two `--line` hairlines (top and bottom), no box, no fill.
- Cells sit on one baseline, spaced with `justify-content: space-between`, so the row spans the rail's full width and its edges line up with the rule under the action links and the planet list.
- Labels use `.label-mono` (Martian Mono 11 px, `--ink-soft`). Values use Barlow Condensed 400, 26 px from 768 px up and 20 px on phones (the existing "Readout value" row of the type table), in `--ink` with `tabular-nums`, so digits tick in place.
- Units follow each value inline in mono 11 px `--ink-soft`, like the clock's state line.
- Values are never amber: amber means now, and these follow whatever time is on the clock.
- Spacing only from the scale: `--space-2` between a label and its value, `--space-3` above and below inside the rules.

**Data and updates.**
- A `Readouts` component computes from `displayTime()` once a second (the existing `useSecondTick`) and whenever the ruler offset changes, so scrubbing recomputes it immediately.
- No network and no Worker: astronomy-engine runs in the browser.
- **Markup:** a `<dl>` with three `<div>` groups (`<dt>` label, `<dd>` value). There's no `aria-live`, because announcing every second would be noise. The masthead's `COMPUTED hh:mm:ss UTC` and the clock's state line already timestamp the figures.

**Motion.** None. Values change in place; nothing fades or counts up.

**Phones.** Show the row at 20 px. I recommend showing it on phones and moving the headline-sentence placeholder into the Details sheet there (see the open questions below), so the top block doesn't grow.

## Files touched
- `src/ui/Readouts.tsx`: new, the row.
- `src/ui/BodyRail.tsx`: swap the placeholder for `<Readouts />`.
- `src/lib/format.ts`: `lightTime(sec)` and `rate(kms)` formatters next to `kmShort`.
- `src/views/live.css`: `.readouts` rules. Remove `.ph-readouts { display: none; }` from the phone query, and hide `.ph-headline` on phones if approved.
- `docs/DESIGN.md`: one line under Layout for the readout row.
- `docs/copy.md`: the three label sets and the light-time and rate formats under Microcopy.

## Risks / open questions
- **Width at 280 px.** The widest realistic row is about `1.36 B KM`, `1 h 19 m` and `RECEDING 12.3 KM/S`, which I estimate at about 260 px of the rail's 280. If it overflows, the fallback is to put each unit under its value. I'll check it in the Saturn and Neptune screenshots.
- **Phones: row or headline sentence?** Both say distance and light time. My recommendation is the row on phones, with the headline sentence only from 768 px up (and in the Details sheet on phones), because the top block is already about 300 px tall at 375. The alternative is to show both and accept a taller block.
- **Full kilometres?** A full figure (`157,104,882 KM`) would visibly tick every second, but at 26 px it needs the whole rail width, which breaks the row. I recommend the short form here and full kilometres in the Details sheet later.
- **Earth's row** measures from the Sun, since Earth is where the visitor is. The `FROM SUN` label says so. The headline sentence (a later plan) can say "You are here" in words.

## Done when
- [x] Screenshots at 375 / 768 / 1440 reviewed with Mars, Saturn, Neptune, the Sun and Earth selected, plus a scrubbed state (+30 days). The row fits at every width (content width equals the rail's: 280 px, 335 px on phones), including the widest case, Neptune: `4.45 B KM · 4 H 07 MIN · RECEDING 29.8 KM/S`, and a constructed worst case with a two-digit light time (`22 MIN 18 S`).
- [x] Values checked against JPL Horizons for Mars at 2026-12-15 15:24 UTC: Horizons gives 1.0499507 AU (157.070 M km) and −14.913 km/s; the app gives 157.087 M km and −14.914 km/s. Both display as `157.1 M KM` and `CLOSING 14.9 KM/S`.
- [x] `scripts/slop-scan.sh` clean; `tsc` and build pass
- [x] Defaults and bans checked by eye: no box, no card, no amber
- [x] Real copy in (labels and formats recorded in copy.md)
- [x] Reduced motion unaffected (nothing animates); no new focus stops; labels use `--ink-soft` (6.9:1 on `--bg`, 6.5:1 on `--bg-raised`)

## Fixed after review
A fresh code review found seven issues, all fixed:
- Light-time units are `MIN`, `S` and `H` (was `M`, which read as "million" next to `M KM`).
- Values and units are separated by literal spaces, so a copy gets `157.1 M KM`, not `157.1M KM`; screen readers hear the units in words from visually hidden spans.
- A rate that rounds to zero is labelled `RANGE RATE` (Earth at perihelion would have read `CLOSING 0.00`).
- Decimals are chosen after rounding, so the rate doesn't jump from `1.00` to `1.0`.
- Light time is rounded down, as copy.md says.
- The row can wrap as a fallback.
- The Details sheet's headline copy is hidden from 768 px up.

To keep the wider units inside 280 px, the spaces are set in the body face and the gap between cells is `--space-2`.

## Found by the render review, and the change it led to
At 280 px one row didn't fit real values. A three-digit distance plus a two-digit light time (Jupiter: `652.4 M KM`, `36 MIN 16 S`; Mercury near conjunction: `216.0 M KM`, `12 MIN 00 S`) wrapped the row 2+1, and the rail jumped about 30 px while scrubbing. My screenshot set left out Jupiter, so I missed it. The value-to-unit space (2.6 px) was also below the scale's 4 px minimum, a squeeze to fit.

Decided (approved): from 768 px up the readouts are a ledger, one line per readout, label left, value right, hairlines between. Phones keep the row (fits at 320 px too, measured). The spaces between value and unit stay in the text for copy-paste, but `font-size: 0` on the `dd` takes them out of the layout, and the gaps come from the scale: `--space-1` value to unit, `--space-2` between light-time pairs.

Fixed meanwhile: `STEADY` replaces `RANGE RATE`; screen readers hear units in words; one fewer stacked rule on phones; the empty actions row no longer adds a 24 px gap in the rail from 768 px up; DESIGN.md lists Barlow Condensed 400.

## Fixed after the second review (2026-12-15)
- The spoken-unit spans get a real font size (they inherited `font-size: 0`, and some screen readers skip zero-size text).
- Phones: three equal columns, the last flush right, so the middle column no longer drifts by body or when CLOSING and RECEDING swap.
- Units tracked like the labels (0.1em); the word space inside `M KM` pulled in.
- Phones: the body list loses its top rule, which ran 9 px under the action link's underline.
- From 768 px up the rail is always backed and pinned below the masthead instead of centred, so the ledger doesn't jump 23 px between bodies with and without a surface link.
- Next: a distance you can watch change, see `live-distance.md` (built 2026-12-28).
- Short desktop windows (checked at 1280 x 720 and 1024 x 600): the rail starts higher and the photos move to the Details sheet, so it clears the scale note and the ruler; `.live` clips instead of hiding overflow, so keyboard focus can't scroll the UI out of place.
- A body picked before the scene finished loading used to be ignored (the camera went to the overview). It's now flown to.
