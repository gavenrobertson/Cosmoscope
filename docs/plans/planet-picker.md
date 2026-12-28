# Plan: The Sun close up, a way back, and a planet list with globes

Status: built on the owner's open request, "continue improving the ui", without this plan being approved first. It records what was done and why, for the owner to accept or change.

## Goal
Flying the live system is the primary action (`docs/brief.md`), and the way into it was the weakest part of the page: a two-line run of small text, in which `SUN` went to the overview and so seemed to do nothing. Nothing on the page said how to get back to the overview either.

## Approach
- **The Sun is a place.** Picking it flies to a close-up, from the overview's side, 1.25 times as far as its zoom limit so the corona shows round it. `?body=Sun` opens there.
- **`← SOLAR SYSTEM`** takes the `SELECTED` line's place while the camera is at a body, and flies back to the overview. The body stays selected. In the overview the line reads `SELECTED` as before. The URL drops `?body=` there. In the short rails, which have no such line, it stands with the Fly-to list under the fold.
- **The Fly-to list** is three columns of three, each name after an 18 px globe drawn from the scene's own maps (`python3 scripts/build-globes.py`, one 10 KB strip). Rows are 28 px, all of it the target. The rail grows by about 25 px, so the windows that drop the photos and the scale note start 10 px taller.
- **The Layers switches** look like switches: the name at the left; at the right the state in words and a square track with a knob. Names and states to screen readers are unchanged.
- **The Sun's surface,** now that it's seen close up: soft mottling and bright threads, hotter ground yellower and cooler ground redder, in place of an even net of cells.

## Files touched
- `src/scene/CameraRig.tsx`, `src/scene/shaders.ts`, `src/scene/Body.tsx`
- `src/state/store.ts`, `src/state/router.ts`
- `src/ui/BodyRail.tsx`, `src/ui/Switch.tsx`, and the three Layers sections
- `src/views/live.css`, `scripts/build-globes.py`, `public/globes.webp`

## Risks / open questions
- No sunspots are drawn: made-up ones would pass for today's real ones. NASA's daily image could show the real ones later.
- `Go to surface` still leads to the Mars view's placeholder blocks. It needs its own plan.

## Done when
- [x] Screenshots at 375 / 768 / 1440 reviewed, flaws fixed
- [x] `scripts/slop-scan.sh` clean
- [x] Defaults and bans checked by eye
- [x] Real copy in
