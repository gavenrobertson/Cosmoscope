# Brief: Cosmoscope

A web app for exploring the solar system in real-time 3D at its true current positions, built on NASA and JPL open data. Owner: Gaven Robertson (side project).

## Who it's for
- **Primary visitor:** a curious member of the public with no space background, often arriving from a news story (a launch, a Mars photo, a solar flare). On a phone as often as a laptop. Wants to look around and be surprised, not read.
- **Secondary visitors:** space enthusiasts who come back to check where things are today and see the newest rover photos; the owner, who doesn't hand-edit content because it all comes from the APIs.

## The one action
The single thing a visitor must be able to do first, within one tap on mobile:
> Fly the live solar system: open straight into a 3D scene with the Sun, planets and spacecraft where they actually are right now, and tap anything to travel to it.

## Supporting actions (in priority order)
1. Go to Mars: see the orbiters and the active rover's location, and browse its newest raw photos by sol.
2. Scrub time: move the clock backward or forward and watch the planets move.
3. Look up any body: what it is, how far away it is right now, and NASA photos of it.
4. See what's happening today: solar flares, asteroids passing Earth, and today's photo of the whole Earth.

## Tone
Three words: awed, quiet, precise.
Sound (owner, 2026-12-15): designed effects per planet (the Sun's fire, Earth's crowd and fairground), off by default. Tried first and kept after a listen.
Not this: a cartoon space game, a hype-driven "explore the cosmos!" landing page, or a cluttered data dashboard.

## The one idea
One sentence that the headline, art, features and even the FAQ title can all come from:
> Everything is where it is right now.

Every planet, probe and rover sits at its real position for this second, every number carries a timestamp, and the clock is the main control. Claims, proof sections, motif and headlines: `docs/idea.md`.

## Reference
- SpaceX's web and spacecraft UI: take its near-black canvas, wide-tracked uppercase labels, hairline rules, sparse type and full-bleed imagery. Don't take its layout, logo or branding. Details in `references/`.
- The real imagery is the art: NASA/JPL photos and planet textures, which are public domain.

## Constraints
- **Content the owner maintains:** none by hand. Everything comes live from APIs and is cached.
- **Existing brand assets:** none. Name: Cosmoscope.
- **Tech / hosting:** Vite + React + react-three-fiber (Three.js), deployed on Cloudflare. A Cloudflare Worker proxies the APIs, keeps the NASA API key secret and caches responses (the shared `DEMO_KEY` hits rate limits quickly).
- **3D quality: realistic and high quality** (owner, 2026-12-14). Real planet textures, each planet's axis on its IAU pole direction, Earth's day and night side from sidereal time (city lights on the night side, clouds, atmosphere), Saturn's rings, an HDR Sun with bloom, and a real star map oriented to the galactic plane. The tick-mark motif and labels sit on top of this realistic scene; they never replace it. Prototype textures are Solar System Scope (CC BY 4.0, credited). Production uses NASA originals, compressed as KTX2, with smaller versions for phones.
- **Performance:** full 3D on mid-range phones with touch controls. Budget textures and polygons for that from the start, with lighter assets on small screens rather than a separate mobile mode.
- **Budget / timeline:** a side project with no deadline. V1 = live solar system + Mars deep-dive. Other things (past mission replays, the sun-activity view, asteroids) come after V1.
- **Must keep:** nothing yet (new repo).

## Data sources (checked 2026-12-14)
| Need | Source | Status |
|---|---|---|
| Planet and Sun positions | astronomy-engine (VSOP87), computed in the browser for any time on the ruler | No network, no key |
| Spacecraft positions | JPL Horizons API (`ssd.jpl.nasa.gov/api/horizons.api`), fetched into a file before each publish (`npm run spacecraft`, `docs/plans/spacecraft-layer.md`) | Works, no key |
| Mars rover raw photos | NASA raw-image feed (`mars.nasa.gov/rss/api/?feed=raw_images`) | Works, no key; picked and kept by the Worker (`/api/mars/sol/<n>`). Perseverance, current sol |
| Mars ground: heights and picture | USGS Mars 2020 landing maps, from Context Camera images (doi.org/10.5066/P906QQT8, P9GV1ND3; CC0), built into files by `scripts/build-mars.py` | Works, no key |
| Gale crater's ground: heights and picture | USGS Gale mosaics (`MSL_Gale_DEM_Mosaic_1m_v3`, `MSL_Gale_Orthophoto_Mosaic_25cm_v3`; F. J. Calef III and T. Parker, from HiRISE, CTX and HRSC images), read in parts by `scripts/build-mars.py` | Works, no key. No limits on use; credit asked for |
| Curiosity's raw photos | NASA's raw-image service (`mars.nasa.gov/api/v1/raw_image_items/`) | Works, no key. Undocumented. Picked by the Worker from NASA's very small copies (`/api/mars/curiosity/sol/<n>`) |
| Curiosity's position and route | NASA's rover-map files (`mars.nasa.gov/mmgis-maps/MSL/`), by the Worker (`/api/mars/curiosity/route`), and saved before each publish (`npm run route`) | Works, no key. Undocumented |
| Perseverance's position and route | NASA's rover-map files (`mars.nasa.gov/mmgis-maps/M20/`), by the Worker (`/api/mars/route`), and saved before each publish (`npm run route`) | Works, no key. Undocumented |
| Mars Rover Photos API (api.nasa.gov) | — | **Archived by NASA.** Don't use |
| Mission and planet photos | NASA Image and Video Library (`images-api.nasa.gov`) | Works, no key |
| Solar flares and CMEs | DONKI (api.nasa.gov) | Needs own API key |
| Today's photo of the whole Earth | EPIC (api.nasa.gov) | Needs own API key |
| Asteroids passing Earth | NeoWs (api.nasa.gov) | Works, needs own key for real traffic |
| Astronomy picture of the day | APOD (api.nasa.gov) | Was returning 503 when checked |

## Trust signals we can actually use
- Every position and photo is real and traceable: say which source and timestamp each one comes from ("Position from JPL Horizons, computed 14 Dec 2026 12:17 UTC").
- Real sol numbers, camera names and dates on every rover photo.
- Real distances, in miles (kilometres on request) and light-minutes, computed for this moment.

## Signature feature (pick one, tied to this client)
**The Now Ruler.** A graduated time ruler along the bottom of the 3D scene. It opens at the current second. Dragging it moves every planet and probe along its real orbit, where orbits are drawn with one tick per day, and recomputes every distance and light delay. NOW snaps back to the present. Motif: graduation ticks (see `docs/idea.md`).
