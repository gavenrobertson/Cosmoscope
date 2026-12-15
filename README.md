<p>
  <img src="docs/assets/readme/live-sky.jpg" alt="Cosmoscope's live sky: the Sun and planets on their real orbits, Mars selected with its distance, light time and closing speed in a side panel, a large amber UTC clock at the bottom left and the Now Ruler along the bottom edge." width="100%">
</p>

# Cosmoscope

**The solar system as it is right now, in 3D, in the browser.**

Cosmoscope opens straight into a live 3D solar system. The Sun and all eight planets sit at their real positions for the current second, computed in your browser. Tap any of them to fly there and see how far away it is and how old its light is. Drag the ruler along the bottom to move time, and watch every planet slide along its orbit.

> **Everything is where it is right now.**
> Most solar-system apps space the planets out evenly and freeze them. Here every position is computed for this second, every number carries a timestamp, and the clock is the main control.

<p>
  <a href="#what-you-can-do">What you can do</a> ·
  <a href="#the-now-ruler">The Now Ruler</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#project-layout">Project layout</a> ·
  <a href="#design">Design</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#credits">Credits</a>
</p>

> [!NOTE]
> **Work in progress.** The live sky, the clock, the Now Ruler, the readouts and sound all work today. Spacecraft, NASA photos and the Mars surface are next, and still show as labelled placeholders in the app. See [Roadmap](#roadmap).

---

## What you can do

| You can | How |
|---|---|
| **Open on the live sky** | No intro, no start button. The scene loads at the current UTC time, and the masthead shows when the positions were computed (`COMPUTED 22:00:38 UTC · ASTRONOMY-ENGINE`). |
| **Fly to any body** | Tap a planet in the scene or pick it from the list. The camera flies in, and the panel shows the body's numbers. |
| **Read its numbers** | Three live readouts: distance from Earth (from the Sun, for Earth), light time, and whether it's closing on Earth or receding, in miles or kilometres per second. |
| **Move time** | Drag the Now Ruler, or use the arrow keys. Every planet, distance and light time recomputes. **NOW** snaps back to the present. |
| **Pick your units** | `MI · KM` switches every distance on screen. Miles by default; the choice is remembered. |
| **Turn sound on** | Each planet has its own synthesized loop, with a soft whoosh on every fly-in. Off until you switch it on in the masthead; remembered. |
| **Share a view** | The URL follows the selection: `/?body=Saturn` opens with Saturn selected. |

### Every planet, at its real tilt and lighting

<table>
<tr>
<td width="33%"><img src="docs/assets/readme/earth.jpg" alt="Earth close-up: December's Blue Marble surface under clouds, with the day side facing the Sun."></td>
<td width="33%"><img src="docs/assets/readme/saturn.jpg" alt="Saturn close-up with its rings, the planet's shadow falling across the far side of the rings."></td>
<td width="33%"><img src="docs/assets/readme/mars.jpg" alt="Mars close-up showing the north polar cap and surface relief."></td>
</tr>
<tr>
<td><b>Earth.</b> The real hemisphere is in daylight, from sidereal time. The surface map matches the month on the clock, with city lights on the night side.</td>
<td><b>Saturn.</b> Its rings, lit by the Sun, with the planet's shadow across them.</td>
<td><b>Mars.</b> Relief from NASA's MOLA elevation data, exaggerated three times so it shows at the terminator.</td>
</tr>
</table>

---

## The Now Ruler

<p>
  <img src="docs/assets/readme/now-ruler.jpg" alt="The live sky scrubbed 86 days ahead: the clock reads 12 March 2027 in white instead of amber, '+86 D 16 H FROM NOW' sits under it, and Mars now reads 67.3 million miles from Earth." width="100%">
</p>

The signature control. A graduated time ruler runs along the bottom of the screen, with one tick per day and longer ticks on the first of each month. Drag it and time moves. Above, the planets slide along their orbits, which carry the same daily ticks for a month either side of the shown day. Tick spacing shows speed: Mercury's ticks are far apart, Neptune's almost touch.

The clock is amber only at the present. Scrub away and it turns white and shows how far you've gone (`+86 D 16 H FROM NOW`). In the screenshot above, Mars has come from 97.4 million to 67.3 million miles away, and its light time from 8 min 42 s to 6 min 01 s.

| Key | Moves time by |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | One day |
| <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> | 30 days |
| <kbd>Page Up</kbd> <kbd>Page Down</kbd> | One year |
| <kbd>Home</kbd> | Back to now |

### On a phone

<table>
<tr>
<td width="50%" align="center"><img src="docs/assets/readme/phone-sky.jpg" alt="Cosmoscope on a 375 px phone: the selected body and its readouts at the top, the solar system in the middle, the clock and ruler at the bottom." width="300"></td>
<td width="50%" align="center"><img src="docs/assets/readme/phone-earth.jpg" alt="Earth selected on a 375 px phone, with distance from the Sun, light time and closing speed above the planet." width="300"></td>
</tr>
</table>

The full 3D scene runs on phones with touch controls, at the texture tier the phone's GPU can hold. There's no separate mobile mode.

---

## How it works

### Positions

Planet and Sun positions come from [astronomy-engine](https://github.com/cosinekitty/astronomy) (VSOP87), computed in the browser for whatever time is on the clock. There's no network call, so scrubbing is instant. Checked against JPL Horizons on 2026-12-15, the app placed Mars about 17,000 km from Horizons' figure out of 157 million, and its range rate matched to about 1 m/s.

### Scale

The real solar system doesn't fit on a screen. Mercury and Neptune have to share a phone, so:

- **Distances** are drawn on a square-root scale. Orbits keep their order and shape.
- **Planets** are drawn larger than life, or they'd be smaller than a pixel.
- **Surface motion** (the Sun's boiling surface, Earth's clouds, Jupiter's bands) is sped up so you can see it move.

The numbers in the readouts are always real; only the picture is scaled. The scene says so in its corner: *Heliocentric, ecliptic plane. Distances on a square-root scale; planet sizes enlarged.*

### Realism

- **Textures** are built from NASA and Solar System Scope sources, compressed as KTX2 in tiers from 1k to 8k. The renderer uses 8k where the GPU and memory allow it, and 4k otherwise.
- **Axes** point along each planet's IAU pole direction.
- **Earth** turns by sidereal time, so the right hemisphere faces the Sun. It wears the Blue Marble map for the month on the clock, city lights from Black Marble on the night side, moving clouds, ocean glint and an atmosphere rim.
- **Relief** on Mars (MOLA) and Mercury (MESSENGER) is derived from elevation data into normal maps.
- **The Sun** is HDR with bloom and a corona. Bloom applies to the Sun only.
- **The stars** are a real Milky Way map, rotated from galactic into ecliptic coordinates.
- **Missing textures** don't break the scene: planets fall back to plain spheres.

### The Worker

One Cloudflare Worker serves the built app as static assets and answers `/api/*`. In development, Vite runs both on one server, matching production. Today the API answers only `/api/health`. The planned routes proxy and cache NASA and JPL data, and keep the NASA API key in a Worker secret, never in the browser.

### Data sources

| Need | Source | Status |
|---|---|---|
| Planet and Sun positions | astronomy-engine (VSOP87), in the browser | **In use** |
| Planet maps | NASA Blue Marble, Black Marble, MOLA, USGS MESSENGER; Solar System Scope | **In use** |
| Spacecraft positions | JPL Horizons API, through the Worker | Planned |
| Mars rover raw photos | NASA raw-image feed (Perseverance) | Planned |
| Photos of each body | NASA Image and Video Library | Planned |
| Solar flares, today's whole-Earth photo, asteroids | DONKI, EPIC, NeoWs (api.nasa.gov, own key) | After V1 |

NASA's Mars Rover Photos API on api.nasa.gov is archived and isn't used.

---

## Run it locally

**You need:** Node.js 20.19+ or 22.12+, `curl`, and Python 3 with `numpy` and `Pillow` (for the texture build).

**1. Install**

```bash
npm ci
```

**2. Build the planet textures.** They're not in git. This downloads the sources once into `.cache/` and writes KTX2 files to `public/textures/`. The full set is large: twelve monthly Earth maps at 21,600 × 10,800 px, plus elevation models.

```bash
npm run textures
```

For a quicker first run, cap the size or limit the bodies:

```bash
node scripts/build-textures.mjs --max=4096 --only=Sun,Venus,Mars,Jupiter,Saturn,Uranus,Neptune,Sky
```

The app runs without textures too, with plain spheres in place of the planets.

**3. Start the dev server**

```bash
npm run dev
```

Open <http://127.0.0.1:5180>. The Worker runs on the same server, so <http://127.0.0.1:5180/api/health> answers too.

### Scripts

| Command | Does |
|---|---|
| `npm run dev` | App and Worker on one dev server, port 5180 |
| `npm run build` | Typecheck, then build the app and Worker into `.cloudflare/output/` |
| `npm run preview` | Serve the production build on port 5181 |
| `npm run typecheck` | `tsc -b` across app and Worker |
| `npm run textures` | Download sources and encode the KTX2 texture tiers |
| `npm run shots` | Screenshot the dev server at 375, 768 and 1440 px into `screenshots/` |
| `npm run slop` | Scan `src/` for unchosen design defaults ([more](docs/starter-kit.md#the-scripts)) |

<details>
<summary><b>Texture build options</b></summary>

```
node scripts/build-textures.mjs [--only=Earth,Mars] [--max=8192] [--jobs=3]
                                [--download-only] [--manifest-only]
```

| Option | Effect |
|---|---|
| `--only=` | Comma-separated bodies: `Sun`, `Mercury`, `Venus`, `Earth`, `Mars`, `Jupiter`, `Saturn`, `Uranus`, `Neptune`, `Sky` |
| `--max=` | Largest tier to encode (default 8192) |
| `--jobs=` | Parallel encodes (default 3) |
| `--download-only` | Fetch sources, encode nothing |
| `--manifest-only` | Rewrite `public/textures/manifest.json` from the files present |

Outputs newer than their source are skipped, so reruns only redo what changed. Smallest tiers are encoded first, so a usable set exists early.

</details>

Deployment to Cloudflare is configured in `cloudflare.config.ts` (Worker name `cosmoscope`, single-page-app fallback, `/api/*` handled by the Worker first). There's no deploy script in the repo yet.

---

## Project layout

```
src/
  App.tsx              picks the view: live sky (/) or Mars surface (/mars)
  views/
    LiveSky.tsx        the main screen, the About sheet and map credits
    MarsSurface.tsx    Mars at Jezero crater (layout only so far)
  scene/               the 3D scene, built with react-three-fiber
    Scene.tsx          the full-bleed scene; tap a body to fly to it
    Body.tsx           a planet: textures, pole, spin, Earth's day and night
    Orbits.tsx         orbit hairlines with one tick per day
    Sky.tsx            the Milky Way star map in ecliptic coordinates
    Effects.tsx        bloom on the Sun, tone mapping, the near-black floor
    CameraRig.tsx      camera flights, and following the selected body
    LabelLayer.tsx     ┤ 97.4 M MI ├ labels with leader lines
    shaders.ts         planet, atmosphere, ring and Sun shaders
    textures.ts        KTX2 loading and tier choice
  ui/
    NowRuler.tsx       the time ruler
    Clock.tsx          the big UTC clock
    Readouts.tsx       distance, light time, range rate
    BodyRail.tsx       the selected body's panel
    Masthead.tsx       name, computed-at stamp, sound, About
    UnitsSwitch.tsx    MI · KM
  audio/               per-planet loops and the fly-in whoosh, synthesized in the browser
  lib/
    astro.ts           positions, distances and light time (astronomy-engine)
    format.ts          numbers, units and times as shown on screen
  state/               a small store and the URL router
  styles/tokens.css    the design tokens
worker/index.ts        the Cloudflare Worker (/api/*)
scripts/
  build-textures.mjs   texture pipeline (download → derive → encode KTX2)
  textures/            elevation-to-normal-map (Python) and KTX2 encoder
docs/                  brief, design system, copy, plans
```

---

## Design

The direction is called **Countdown Clock**, after the press-site countdown clock at Kennedy Space Center: huge flat numerals that everyone watches, because time is the event. Cosmoscope's clock never stops at zero. It reads *now*, in amber, over a realistic solar system on a warm black canvas.

| Element | Choice |
|---|---|
| **Type** | Barlow Condensed for the clock and values, Barlow for sentences, Martian Mono for labels and units. Live numbers use tabular figures, so digits tick in place without shifting. |
| **Color** | Warm near-black, warm off-white text, and one accent, sodium amber, which means *now*. Contrast is at least 6.9:1 for all text. |
| **Motif** | Graduation ticks, one per day: on the orbits, on the ruler, and in the `┤ ├` brackets around every label. |
| **Motion** | One staggered reveal on load, camera flights between bodies, and slow, continuous surface motion. With `prefers-reduced-motion`, the reveal is instant, flights become cuts and the surfaces hold still. The clock keeps ticking, because it's data. |
| **Tone** | Awed, quiet, precise. Not a cartoon space game, a hype page or a data dashboard. |

The full system, with tokens, type scale, layout rules and the directions that were tried and rejected, is in [`docs/DESIGN.md`](docs/DESIGN.md) and [`docs/directions.md`](docs/directions.md).

### How it's being built

Cosmoscope is built step by step with Claude Code, on a starter kit for sites that don't look AI-generated: a brief first, then a single idea, five design directions, live prototypes, a locked design system, and a plan before every feature. Every screen is screenshotted at three widths and reviewed by a separate session from the one that built it. The kit and its workflow are described in [`docs/starter-kit.md`](docs/starter-kit.md). The project's own record is in `docs/`:

| File | What's in it |
|---|---|
| [`docs/brief.md`](docs/brief.md) | Who it's for, the one action, tone, data sources, constraints |
| [`docs/idea.md`](docs/idea.md) | The one idea, the claims the app makes, and how each one is shown |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Tokens, type, layout, motion, defaults and bans |
| [`docs/copy.md`](docs/copy.md) | Voice, facts and every label's exact wording |
| [`docs/plans/`](docs/plans) | One plan per feature, written before the code |

---

## Roadmap

**V1: the live solar system and Mars**

- [x] Live sky at the current second, all nine bodies
- [x] Fly to any body; distance, light time and range rate
- [x] The Now Ruler, with keyboard control
- [x] High-resolution planets: KTX2 tiers, relief, Earth day and night
- [x] A scene that moves: the Sun's surface, Earth's clouds, Jupiter's bands
- [x] Miles and kilometres
- [x] Per-planet sound, off by default
- [ ] Spacecraft layer: Voyager 1 and 2, Parker Solar Probe, JWST and the Mars orbiters at their JPL Horizons positions
- [ ] Light delay: a pulse crossing from the selected body to Earth at true relative speed
- [ ] NASA photos of each body, credited
- [ ] Mars surface: Perseverance's position at Jezero crater, the sol clock, and the newest raw photos pinned where they were taken
- [ ] A distance that visibly changes every second ([plan](docs/plans/live-distance.md))
- [ ] Loading screen, first-arrival flight and logo ([plan](docs/plans/arrival-and-life.md))
- [ ] About text, data sources and the NASA disclaimer

**After V1**

- [ ] Flare log: the past week's solar flares on the Sun (DONKI)
- [ ] Close calls: asteroids passing Earth today (NeoWs)
- [ ] Today's photo of the whole Earth (EPIC)

---

## Credits

**Planet maps**

- **Earth:** NASA Blue Marble Next Generation, one map per month. City lights: NASA Black Marble 2016. Clouds, relief and oceans: Solar System Scope, CC BY 4.0.
- **Mars:** Solar System Scope, from Viking imagery, CC BY 4.0. Relief: NASA MOLA elevation.
- **Mercury:** Solar System Scope, from MESSENGER imagery, CC BY 4.0. Relief: USGS MESSENGER elevation model.
- **Sun, Venus, Jupiter, Saturn, Uranus, Neptune and the stars:** Solar System Scope, from NASA and ESO imagery, CC BY 4.0.

**Also**

- **Positions:** [astronomy-engine](https://github.com/cosinekitty/astronomy) by Don Cross.
- **Built with:** React, Three.js, react-three-fiber, Vite, Cloudflare Workers.
- **Fonts:** Barlow, Barlow Condensed and Martian Mono, under the SIL Open Font License.

Cosmoscope is an independent side project by Gaven Robertson. It is **not affiliated with or endorsed by NASA**.
