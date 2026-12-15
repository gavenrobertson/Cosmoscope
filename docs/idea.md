# The one idea: feature mining (step 1)

> **Everything is where it is right now.**

Most solar-system apps space the planets out evenly and freeze them. In Cosmoscope, every planet, probe and rover is at its real position for this second, every number has a timestamp, and the clock is the main control.

Numbers below were pulled live on **2026-12-14 12:00 UTC** (JPL Horizons, NASA raw-image feed). In the product they are always computed live. These figures only show what a headline looks like on a real day.

## 1. Claims the site makes to a visitor

| # | Claim | V1? |
|---|---|---|
| 1 | Every planet is where it actually is right now. | V1 |
| 2 | What you see in the sky is old light: minutes for the Sun and planets, a day for Voyager. | V1 |
| 3 | The planets move every day, by amounts you can measure. | V1 |
| 4 | Real spacecraft are out there right now, and we know exactly where. | V1 |
| 5 | A rover is working on Mars today. | V1 |
| 6 | There are new photos from Mars today, and each was taken from a real spot. | V1 |
| 7 | The Sun is active this week. | After V1 |
| 8 | Rocks pass Earth every day. | After V1 |

## 2. Proof: one interactive per claim

| # | Name | What the visitor does | What changes on screen |
|---|---|---|---|
| 1 | **Live Sky** | Opens the app. Nothing else. | The scene loads at the current UTC time, not a default date. A corner readout ticks every second ("Computed 12:00:04 UTC · JPL Horizons"). Tapping a planet flies the camera to it. |
| 2 | **Light Delay** | Taps "Light" on any body. | A pulse of light leaves the body and crosses to Earth at true relative speed. A counter shows "Left Mars 8 min 49 s ago". At Voyager 1 it reads "24 h 2 min". |
| 3 | **The Now Ruler** (signature) | Drags the ruler at the bottom of the screen. Taps NOW to snap back. | Time scrubs. Every orbit shows one tick per day, and the planets slide along their ticks. All distances and light times recompute. Presets jump to real dates (Perseverance landing, 18 Feb 2021). |
| 4 | **Probe Layer** | Toggles "Spacecraft". | Voyager 1 and 2, Parker Solar Probe, JWST and the Mars orbiters appear at their Horizons positions, each with its distance and signal delay. |
| 5 | **Sol Clock** | Taps Mars, then "Surface". | The camera descends to Jezero crater. A pin marks Perseverance's last reported position. The readout shows the current sol (2068) and local Mars time. |
| 6 | **Photo Pins** | Swipes the photo strip, which is ordered by sol. | Each raw photo is pinned in 3D where the rover took it and labelled with camera, sol and UTC time. The newest is today's ("PIXL · Sol 2068 · 06:25 UTC"). |
| 7 | **Flare Log** (after V1) | Opens the Sun. | Each DONKI flare from the past 7 days is a pulse on the Sun's surface at its real time. |
| 8 | **Close Calls** (after V1) | Toggles "Asteroids". | Today's NeoWs close approaches are drawn as passing arcs, with miss distance measured in Moon distances. |

## 3. Visual motif: graduation ticks

A hairline ruler graduation, where one tick is one unit of time. Every view takes the motif from the idea: position is a function of time.
- **Orbits** are hairlines with one tick per day. Tick spacing shows speed, so Mercury's ticks are far apart and Neptune's almost touch. You can read the physics without reading a word.
- **The Now Ruler** is the same graduation laid flat as the time control.
- **Labels and readouts** use small mono text between tick brackets (`┤ 158.5 M km ├`) attached to the body with a leader line, never boxed in cards.
- **The photo strip** is a sol ruler. Photos hang off it at the sol they were taken.
- **The display font** uses tabular figures so live numbers tick in place without shifting. Headlines are wide-tracked uppercase, in the SpaceX-reference spirit. The font itself is chosen in step 2.

## 4. Public-domain images and how to treat them

| Image | Why | Treatment |
|---|---|---|
| Galileo, *Sidereus Nuncius* (1610): Jupiter's moons sketched night by night | The first record of "where things are right now", repeated over time. It's the ancestor of this app. | White line art on the near-black canvas, with modern tick graduations laid under his dots. Used on the About and loading screen. |
| Trouvelot, *Mars, observed September 3, 1877* (NYPL, public domain) | Mars drawn by hand, 149 years before today's rover photo | Duotone in the accent color, beside the newest Perseverance photo: "1877: drawn by eye. Sol 2068: photographed at 06:25 UTC." |
| Voyager 1, *Pale Blue Dot* (1990, NASA) | Where Voyager 1 was then, versus where it is now (24 h of light away) | Left as a real photo with no stylizing. One tick bracket marks the dot. Shown at Voyager 1 in the Probe Layer. |

## 5. Headlines

Numbers in [brackets] are computed live. The bracketed figure is what it read on 2026-12-14 12:00 UTC.

1. **Live Sky:** "This is the sky at [12:00] UTC. Not a diagram."
2. **Light Delay:** "The Sun you see is [8] minutes old."
3. **Now Ruler:** "One swipe, one year. Earth just covered 940 million km."
4. **Probe Layer:** "Voyager 1's signal takes [24 hours] to get home."
5. **Sol Clock:** "Sol [2068]. Perseverance is working right now."
6. **Photo Pins:** "Taken on Mars at [06:25] UTC today."
7. **Flare Log:** "[N] flares on the Sun this week."
8. **Close Calls:** "[9] asteroids pass Earth today."

Fixed fact: 940 million km is one Earth orbit (2π × 1 AU). Everything else comes from the data.
