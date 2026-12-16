# Plan: Imperial units with a switch to metric

## Goal
The owner wants distances in imperial by default, with a way to switch to metric (2026-12-15). Most visitors in the US read miles faster than kilometres. The numbers are the point of "Fly the live system", so they should be in the units the visitor thinks in.

## Approach
- **Default imperial.** Distances in miles (`91.5 M MI`, `2.51 B MI`), range rate in miles per second (`0.11 MI/S`). Same rounding rules as metric: one decimal under a billion, two from a billion up; rate with two decimals under 1 and one from 1 up. Light time doesn't change.
- **The switch:** a two-option text toggle, `MI · KM`, at the end of the rail's actions row (beside Details on phones; alone in that row, under the photos, from 768 px up; in short windows where Go to surface and Details fill the row, it wraps to its own line, right-aligned). Mono 11 px like the body list. The chosen unit is `--ink` and underlined, the other `--ink-soft`; hover changes color only. Each option is a button with `aria-pressed`, in a group labelled "Distance units". Targets at least 24 px tall.
- **Remembered** in localStorage (`cosmoscope.units`), like the sound switch. Read once at start; no flash, because the first render already uses it.
- **Everything with a distance follows it:** the readouts, the scene labels (`SUN ┤ 91.5 M MI ├`), and what screen readers hear ("million miles", "miles per second").
- 1 mile = 1.609344 km exactly.

## Files touched
- `src/lib/format.ts`: unit-aware distance and rate formatting
- `src/state/store.ts`: `units: "imperial" | "metric"`, remembered
- `src/ui/Readouts.tsx`, `src/scene/LabelUpdater.tsx`: use it
- `src/ui/UnitsSwitch.tsx` (new), `src/ui/BodyRail.tsx`, `src/views/live.css`
- `docs/DESIGN.md`, `docs/copy.md`: readout formats and the switch's microcopy

## Risks / open questions
- **Rail height from 768 px up:** the actions row now always shows, adding about 30 px. The short-window rules (760 px and 640 px tall) need rechecking at 1280×720 and 1024×600.
- **Placement:** the toggle is in the rail, not the masthead, because the phone masthead has no room left (time, Sound and About fill it).
- The pending live-distance plan (`live-distance.md`) uses kilometres in its examples; if it's approved, the "since you arrived" change follows this switch too.

## Done when
- [ ] Screenshots at 375 / 768 / 1440 and the two short windows reviewed, flaws fixed
- [ ] `scripts/slop-scan.sh` clean
- [ ] Defaults and bans checked by eye
- [ ] Switch works by keyboard with focus visible; the choice survives a reload
- [ ] Real copy in (`MI` / `KM`, the screen-reader words)
