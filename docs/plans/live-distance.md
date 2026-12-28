# Plan: a distance you can watch change

**Status:** done 2026-12-28 (fresh code and render reviews, their findings fixed): built as option B, the full distance ticking, which is what the owner was offered and approved. It didn't need the Worker: `scripts/build-distances.mjs` asks JPL Horizons for each distance every 3 hours over 13 months and stores how far off the app's figure is (`src/data/distances.json`); `src/lib/correction.ts` takes that off. The figure is within 2.5 km of Horizons for the Sun, the planets, both Voyagers, New Horizons, Psyche and Juice, from 30 days back to 13 months ahead. Elsewhere it's rounded as before. Dropping astronomy-engine's aberration step also removed most of the 17,000 km error described below, everywhere. It has to be rerun before each publish (`npm run spacecraft` does it): a year without one and every distance is rounded again. Uranus's and Neptune's real distances are known less exactly than Horizons' own digits; About says so.

From the render review (2026-12-15): at one decimal of millions, Mars's distance changes about once every two hours and light-time seconds every few hours. In a normal visit the readouts sit still and read like a static fact sheet, which works against "everything is where it is right now".

## Goal
Something in the readouts visibly moves every second, so the visitor sees the system moving now. Every digit shown has to be true.

## The catch: precision
Ticking means showing single kilometres, but our positions come from astronomy-engine in the browser. Checked against JPL Horizons on 2026-12-15, the app had Mars at 157.087 M km and Horizons had 157.070 M km. That's about 17,000 km apart, so in a full figure like `157,086,412 KM` the last five digits would be invented. That would break "precise" and the ban on fake data.

The range rate is far more accurate (−14.914 vs −14.913 km/s, about 1 m/s apart). So the *change* in distance can be shown to the kilometre even where the absolute distance can't.

## Options

**A. Change since you arrived (recommended now).** Add one line to the readouts, e.g. `SINCE 17:14 UTC  −1,342 KM`. It counts the kilometres the body has closed or receded since the page opened (or since the ruler last moved), from the rate integrated over time. It ticks every second at 14.9 km per step for Mars. It's true to about 1 m/s × the time elapsed, so the digits it shows are real.
- From 768 px up: a fourth ledger line.
- On phones: a line under the row, or in the Details sheet only. To be decided on the screenshots.

**B. Full kilometres from JPL Horizons (later, with the Worker).** The Worker's planned `/api/horizons` route fetches the true distance with a timestamp, caches it, and the page carries it forward each second with the rate. Then `157,070,214 KM` would be right to a few km. This needs the Worker route and Horizons rate-limit handling, and it only works for "now". While scrubbing, fall back to the rounded local figure.

**C. More decimals locally.** For example `157.0864 M KM`. Rejected: the extra digits are the same false precision as above, just shown smaller.

## Approach (option A)
- Pure, tested logic in `src/lib/format.ts`. The rate is integrated with the existing `readout()` sampling: distance(now) − distance(start), where the difference cancels the model's absolute error.
- Reset the reference point when the ruler moves or the body changes, so "since" always matches what's on screen.
- Style: the Readout value type. The label is mono, e.g. `SINCE 17:14 UTC`, with the reference time shown so the line carries its timestamp, like every number on the site.
- Reduced motion: the digits still update each second, because they're data, like the clock.

## Files touched
- `src/lib/format.ts`, `src/ui/Readouts.tsx`, `src/views/live.css`
- `docs/DESIGN.md` (readouts line), `docs/copy.md` (label), `docs/plans/instrument-row.md` (link here)

## Risks / open questions
- Phone space: a fourth readout doesn't fit the three-across row. It needs a second row, or it stays out of the rail on phones.
- At Neptune the change is about 30 km/s, so the counter grows to 6–7 digits in an hour-long visit. That's fine at the ledger width; check on phones.
- Is "since you arrived" clear to a non-specialist? The copy needs a read-aloud test (copy.md voice rules).

## Done when
- [x] Screenshots at 375 / 768 / 1440, including after a scrub and after a body switch
- [x] The difference agrees with Horizons over one hour to within 10 km for Mars and Jupiter
- [x] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye
- [x] Fresh code and render review
