# Plan: turn and zoom without a drag, and a motion switch on the page

From the 2026-12-20 audit (items 21 and 22). Today the 3D view only turns with a one-finger or mouse drag and only zooms with a wheel or a pinch. Nothing in it takes keyboard focus: the tab order runs brand, Sound, About, Mi, Km, the nine bodies, the ruler, Layers, Now. The scene's own motion (the Sun's surface, Earth's clouds, Jupiter's bands, the corona) runs for as long as the page is open, and only the system's reduced-motion setting stops it.

That fails WCAG 2.1.1 (keyboard), 2.5.1 (pinch needs a single-pointer alternative), 2.5.7 (dragging needs a non-drag alternative) and 2.2.2 (motion that starts by itself, lasts over 5 s and runs next to other content needs a pause). DESIGN.md calls the surface motion decoration ("not real time"), so 2.2.2's "essential" exception doesn't apply.

## Goal
Everyone can do the one action, "Fly the live solar system", the whole way: fly to a body with the Fly-to list, then turn round it and move in or out, by keyboard, by single taps or by voice and switch control. Anyone who finds the moving surfaces distracting can stop them from the page, without changing a system setting. The clock and the real positions keep running either way, because they're the data.

## Approach

### 1. Keyboard on the 3D view
- **The scene becomes one tab stop.** The `.scene` host gets `tabIndex={0}`. Its stop comes right after the Fly-to list, so the path is "fly to Mars, then look round it". Today `<Scene />` is first in `LiveSky`'s DOM, so it would be the first stop, before the wordmark. Render it after `<BodyRail />` instead and give `.scene` `z-index: 0`, so it still paints under the labels and every overlay (they're 1–3). No positive tabindex.
- **Keys, only while the scene has focus.** No listener on `window`, so nothing is taken from the ruler or from screen-reader keys elsewhere. Only these keys call `preventDefault()`, and Tab is never trapped.

  | Key | Does |
  |---|---|
  | `←` `→` | Turn round the body (or the Sun in the overview) by 15°; with Shift, 45° |
  | `↑` `↓` | Tilt over or under it by 15°, within the controls' polar limits |
  | `+` (also `=` and keypad `+`) | Zoom in one step (distance × 0.8) |
  | `−` (also `-`, `_` and keypad `−`) | Zoom out one step (distance × 1.25) |

- **The same steps as a drag.** three-stdlib 2.36's OrbitControls keeps `rotateLeft` and `rotateUp` private, so the audit's suggestion is done with its public API: `setAzimuthalAngle(getAzimuthalAngle() ± step)`, `setPolarAngle(...)`, `dollyIn(0.8)` and `dollyOut(0.8)`. Each calls `update()`, so `minDistance` (DESIGN.md's zoom limit: one texel per device pixel, 1.5 radii for the Sun), `maxDistance` and the polar limits apply as they do to a drag. Following a body through time keeps working, because CameraRig only adds the body's movement and the turn of the sunlight on top of wherever the camera is.
- **One helper for keys and buttons.** `src/scene/viewSteps.ts` exports `turn(dx, dy)` and `zoom(dir)`, so a key and a button do exactly the same thing. CameraRig puts the controls in `registry.controls`, so DOM code outside the Canvas can reach them.
- **During a flight.** The 1.4 s flight writes the camera every frame, so a step pressed mid-flight would be lost. The helpers first end the flight at its destination (a `registry.endFlight()` that CameraRig sets), then apply the step.
- **Damping.** Off while motion is reduced (by the system or by the new switch in part 3), so each step lands at once. Otherwise a step eases out like the end of a drag does.
- **Name and role.** `role="img"` can't take focus or keys. The host becomes `role="application"` with `aria-roledescription="3D view"` and the label "Solar system at the time on the clock". `aria-describedby` points to a visually hidden hint: "Arrow keys turn the view. Plus and minus zoom. The Fly to list travels to a planet." `application` makes screen readers pass the arrow keys through, which is what they're for here (see the open questions).

### 2. Focus that you can see
- DESIGN.md's ring (2 px `--ink`, 3 px offset) can't sit on the canvas edge: the canvas is full-bleed, and the masthead, rail and ruler cover its edges. So the ring outlines the **free band**, the part of the scene the UI leaves open, which is also where CameraRig frames a selected body:
  - From 768 px up: from `--space-3` below the masthead to `--space-3` above the ruler, from `--space-3` in from the left edge to `--space-3` left of the rail.
  - On phones: between the rail band and the clock, `--space-3` inside each.
- It's a sibling element (`.scene-focus`, `aria-hidden`, `pointer-events: none`, under the overlays) that shows only while the host matches `:focus-visible`, so a mouse click never shows it. Its edges come from the same measurement as CameraRig's `band()`, written to `.live` as custom properties (`--free-top`, `--free-bottom`, `--free-right`). These are measured lengths, not tokens. Audit item 3 extends `band()` to phones; this plan reuses it, so the frame and the framing agree.
- **A key hint you can see.** While the frame shows, one mono line sits inside its top-left corner on a `--bg-raised` backing: `← → ↑ ↓ TURN · + − ZOOM`, 11 px, `--ink-soft` (6.5:1 on `--bg-raised`). Mouse and touch visitors never see it. The arrows are text characters, like the one in "Go to surface →", not icons.

### 3. View buttons for single taps, voice and switch control
- **A group named "View"** of six square text buttons: `←` `→` (Turn left, Turn right), `↑` `↓` (Tilt up, Tilt down), `+` `−` (Zoom in, Zoom out). The accessible names are the words. One tap is one step, the same step as a key.
- **Look.** Square, radius 0, a `--bg-raised` fill with a `--line` hairline, like every panel. The glyph is Barlow 500 16 px, `--ink-soft` at rest and `--ink` on hover. Hover changes colour only, and the colour gets brighter, not dimmer (unlike the ruler buttons, audit item 23). Focus uses the standard ring. Never amber.
- **Size.** Each square is `--space-5` (32 px) with `--space-2` between squares. A `--space-2` padding with a matching negative margin, the `.units` pattern, makes each hit area 48 px, and neighbouring hit areas meet without overlapping.
- **Place.**
  - From 768 px up: one row of six (232 px), right-aligned with the rail's right edge, its bottom `--space-4` above the ruler, like the clock. The scale note moves up to sit above the row, or into the rail's foot as audit item 30 suggests (open question).
  - On phones: three rows of two (72 × 112 px) at the right inset, their bottom level with the clock's bottom, to the right of the clock's digits. At 375 px the clock ends at 263 px and the block starts at 283. The digits are 23vw wide, so at 320 px they end at about 227 px and the block would start at 228: below about 360 px wide the block sits above the clock instead, its bottom `--space-3` over the date line.
- `data-obstacle`, so planet labels keep off them. They're siblings of `.scene`, not children, so a tap on them can't also select a body under them.

### 4. A motion switch on the page
- **The switch.** `MOTION ON` / `MOTION OFF`, the same pattern as the Sound switch: a button with `aria-pressed` and the state in its words. If the fix for audit item 47 changes how Sound states its state, this switch copies that fix.
- **Place.** First row of the Layers sheet, above Spacecraft and Light delay, at every width. Like the layers, it changes what the scene shows. The masthead has no room for it: at 375 px the time, Sound and About fill it, and at 768 px the wordmark and the source line already take 638 of its 704 px. The About sheet's scale-note paragraph says where the switch is.
- **Remembered** in localStorage (`cosmoscope.motion`, `"off"` or absent), read once in `store.ts` like sound and units. On by default.
- **One flag.** `motion.reduced = userOff || query.matches` in `src/scene/motion.ts`, recomputed when either changes. The system setting wins: while the system asks for reduced motion, the switch reads `MOTION OFF`, is disabled, and a line under it says "Your device asks for reduced motion."
- **What stops** is exactly the list under DESIGN.md's `prefers-reduced-motion` rule, with nothing added or left out:
  - The reveal is instant, and so is the backing fade.
  - Camera flights become cuts.
  - Clouds and planets stop spinning (Body.tsx gates the spin of every body but Earth).
  - The living surfaces freeze (`motionTime` stops).
  - The orbit fade is instant.
  - Camera damping is off (new, from part 1).
- **What keeps going:** the clock ticks, every body keeps its real position for each second, Earth keeps its sidereal rotation (that's the real day side, so it's data), and scrubbing the ruler still moves everything, because the visitor is doing it. Sound has its own switch.
- **CSS.** The reveal and the backing fade sit under `@media (prefers-reduced-motion: no-preference)` (`base.css` 54–57, `scene.css` 35–37). Each also gets a `:root[data-motion="off"]` override. `store.ts` sets `document.documentElement.dataset.motion` when it reads the remembered choice, before the first render, so a remembered "off" never shows the reveal.
- **Turning it back on** carries on from the frozen frame. `motionTime` only grows smoothly, so nothing jumps.

## Files touched
- `src/scene/Scene.tsx`: tab stop, role, name, description, key handler.
- `src/scene/viewSteps.ts` (new): `turn()` and `zoom()`, shared by keys and buttons.
- `src/scene/registry.ts`: `controls` and `endFlight`.
- `src/scene/CameraRig.tsx`: registers the controls and `endFlight`, sets damping from `motion.reduced`, writes `--free-*` for the focus frame.
- `src/scene/motion.ts`: `reduced` from the switch or the system setting.
- `src/scene/scene.css`: `.scene` `z-index: 0`, `.scene-focus` and the key hint, the `data-motion="off"` reveal override.
- `src/ui/ViewControls.tsx` (new): the six buttons.
- `src/ui/MotionSwitch.tsx` (new), `src/state/store.ts`: the remembered switch.
- `src/views/LiveSky.tsx`: DOM order, `<ViewControls />`, the switch in the Layers sheet.
- `src/views/live.css`: button group placement at both breakpoints, and the scale note if it moves.
- `src/styles/base.css`: the `data-motion="off"` override for `.reveal` and the backing fade.
- `docs/DESIGN.md`: Layout (the view buttons; the scene's focus frame), Motion (the switch does what the system setting does), Color rules (the scene's focus ring follows the free band).
- `docs/copy.md`: the switch, the button names, the visible key hint and the hidden description.

## Risks / open questions
- **`role="application"` or a focusable group?** `application` is the honest role for a widget that handles arrow keys itself, but some screen-reader users find it heavy. The alternative is `role="group"` with the same name, and screen-reader users switch to focus mode by hand. I recommend `application`. Testing with NVDA and VoiceOver decides it.
- **Six buttons or two?** Six (turn, tilt, zoom) meet 2.5.7 for everything a drag does. Two (zoom only) are quieter, but turning and tilting would then need a drag or the keyboard. I recommend six, then judging them on the 375 and 1440 screenshots.
- **Show the buttons on every device?** I recommend yes: 2.5.7 isn't only about touch, and voice and switch users are on desktops too. The alternative shows them only on `(any-pointer: coarse)` and while focus is in the scene.
- **Bottom-right is crowded from 768 px up:** the scale note is there, and in short windows the rail reaches down towards it (audit items 0 and 30). The row needs the rail to end above it. Check 1024 × 600 and 1280 × 720 once the rail-height fixes (and possibly `rail-redesign.md`) are in.
- **Should Layers become "View"** once it holds the motion switch? It's not a layer. Renaming is a copy change for the owner.
- **Hold to repeat?** In v0 one tap is one step. A held button repeating every `--dur-fast` would be kinder to switch users, but it needs a press timer. Decide after trying it.
- **The OS setting wins** in this plan: a visitor whose system asks for reduced motion can't turn motion back on from the page. Is that right, or should the page be allowed to override it?
- Audit item 58 (the composer still renders 60 frames a second under reduced motion) matters more once motion can be switched off from the page. It's tracked with the camera fixes.

## Done when
- [ ] Screenshots at 375 / 768 / 1440 and at 1024 × 600, at rest and with keyboard focus on the scene (frame and hint showing), reviewed and flaws fixed. The hint shows only where the free band is 180 px tall or more and the screen 360 px wide or more, and not where a phone's band is under 120 px; elsewhere the frame shows alone and the 3D view's description carries the keys
- [x] Every key and button checked in the page: the camera's angle and distance change by the step, stop at the zoom limit, and a step during a flight isn't lost (2026-12-20, with damping off: ← and the Turn buttons 15°, Shift+→ 45°, ↑ ↓ and the Tilt buttons 15°, + and − ×0.800 and ×1.250; 40 presses of + stop at the Sun's limit, 5.32 radii at 1440 × 900; ← pressed 150 ms into a flight to Jupiter lands about 15° round from the flight's own arrival)
- [x] Motion off: `motionTime` holds still, flights cut, the reveal doesn't play on reload, and the clock still ticks; the choice survives a reload; with reduced motion emulated, the switch reads off and is disabled (`motionTime` held at the same value over 3 s and grew again once back on; the reveal's animations are `none` after a reload; `cosmoscope.motion` kept; the flight cut checked in the code, `start()` under `motion.reduced`)
- [x] Tab order: …, the Fly-to list, the 3D view, the ruler, Layers, Now; no trap; focus visible on every new control (as built the six View buttons follow the 3D view, before the ruler)
- [x] Contrast: the hint and button glyphs at least 4.5:1 on `--bg-raised` (`--ink-soft` 6.5:1, `--ink` 15.3:1)
- [x] `scripts/slop-scan.sh` clean; Defaults and bans checked by eye (no icons, no pills, no amber, no glow)
- [x] Real copy in, recorded in copy.md
- [ ] Fresh code review and render review

## Status
Approved 2026-12-20 ("continue making better, improve UI"), with the recommended answers:
- `role="application"` on the scene host.
- Six buttons (turn, tilt, zoom), shown on every device.
- The scale note moves up to sit above the button row (it stays bottom-right, as DESIGN.md places it).
- Layers keeps its name for now; renaming it is a copy question for the owner.
- No hold-to-repeat in v0.
- The system's reduced-motion setting wins over the page switch.
Build after the rail diet in `rail-redesign.md`, so the button row is placed against the shorter rail.

**Built 2026-12-20.** Shipped: the 3D view is one tab stop after the Fly-to list (`role="application"`, "3D view"), with the arrow, Shift and +/− keys through `viewSteps.ts`; a step mid-flight ends the flight first. The focus frame outlines the free band (`--space-3` inside it from 768 px up, `--space-1` on phones and where the band is under 180 px; the whole scene between the rail's band and the ruler where a phone's band is under 120 px; left of a side sheet while one is open), with the key hint where there's room. Six View buttons (`--space-5` squares, 40 px hit areas; one row from 768 px up, three rows of two on phones, a row above the clock under 360 px wide). The Motion switch, first in the Layers sheet, remembered, the system setting winning; camera damping off under reduced motion. The scale note sits above the button row and hides under 660 px tall (the sheets end with it). The Sun's zoom limit is no longer 1.5 radii (see `audit-decisions.md`). Not done: no hold-to-repeat (as decided); Layers keeps its name; no screen-reader test with NVDA or VoiceOver yet; the screenshot set and a fresh code and render review are still open.
