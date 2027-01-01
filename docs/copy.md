# Copy: Cosmoscope

Placeholder marketing copy is the second-biggest AI tell after fonts. Real copy goes here, and pages pull from it.

## Voice
- **Sounds like:** a quiet mission controller reading out what's true right now: "Mars is [live distance] miles away. Its light left [N] minutes ago." (pattern only; the numbers come from the data)
- **Doesn't sound like:** a space-themed SaaS landing page, a kids' cartoon, or a press release.
- Numbers come from the live data, with units and a timestamp. Never a made-up or rounded-for-drama figure.
- Use specific nouns, numbers, names and places: "Opens at 7. Ships in 2 days. 14 people, one office, since 2009."
- Short sentences. Contractions are fine.
- Every headline follows the one idea in the brief.

## Banned phrases
elevate · seamless · unleash · supercharge · journey · empower · boost · transform your · cutting-edge · world-class · next-level · "we're passionate about" · "your one-stop shop" · "look no further" · any line a competitor could use unchanged

## Facts (source of truth)
| Item | Value | Source / confirmed by |
|---|---|---|
| Name | Cosmoscope | Owner, 2026-12-14 |
| Owner | Gaven Robertson (side project) | Owner |
| What it is | Real-time 3D solar system explorer built on NASA/JPL open data | Owner |
| Planet positions | astronomy-engine, computed in the browser | Checked against JPL Horizons 2026-12-15 |
| Distances | The same, corrected with JPL Horizons' figures for the next 13 months, stored before each publish (`npm run spacecraft`); within 3 km of it, centre to centre | Checked 2026-12-28, 21 moments |
| Spacecraft positions | JPL Horizons, fetched before each publish (`npm run spacecraft`); within 10,000 km of it | Checked 2026-12-23, 20 dates each |
| Mars photos | NASA raw-image feed (Perseverance; sol 2068 on 2026-12-14) | Checked live 2026-12-14 |
| Mission/planet photos | NASA Image and Video Library (public domain, credit "NASA" / "NASA/JPL-Caltech") | Checked live 2026-12-14 |
| Not used | api.nasa.gov Mars Rover Photos API (archived by NASA) | api.nasa.gov banner |
| Affiliation | Independent. **Not affiliated with or endorsed by NASA.** Must be said; it's in the About sheet, under the credits, at every width (the layout has no footer) | NASA media guidelines |
| Address / phone / hours | n/a (web app) | |

## Page copy

### Home
- **Headline:**
- **Subhead:**
- **Primary action label:**
- **Sections:**

### <Page>
-

## Microcopy
- Readout labels: `FROM EARTH` (`FROM SUN` for Earth) · `LIGHT TIME` · `CLOSING` / `RECEDING` from the sign of the range rate, or `STEADY` when it rounds to zero (Earth at perihelion and aphelion; Jupiter at opposition).
- Times: the visitor's own, 12 or 24 hours as their browser is set. Clock date line `MON 28 DEC 2026 · CST` (`GMT+5:30` where English has no short name; no weekday under 360 px); state line `NOW · 16:15 UTC` or `+12 D 04 H FROM NOW · 16:15 UTC` (no `FROM NOW` under 768 px, and no UTC away from now under 360 px); no UTC there when the visitor's time is UTC. Only the masthead's `COMPUTED 16:15:10 UTC`, launch dates and fetch dates are in UTC.
- Units: imperial by default, metric on request. Switch: `MI · KM`, the chosen one underlined; screen readers hear it as the group "Distance units" with "Mi" and "Km" pressed or not.
- Readout formats: distance in full (`87,458,830 MI`, `140,751,340 KM`) where it's known to a few miles, otherwise as on the scene labels (`97.6 M MI`, `2.51 B MI`; metric `157.1 M KM`, `1.36 B KM`); light time `8 MIN 44 S` under an hour, `1 H 15 MIN` from an hour up, rounded down like elapsed time (`MIN`, never `M`, so it can't read as million); range rate in mi/s (km/s in metric) with two decimals under 1 (`0.11`) and one from there up, a space between every value and its unit. Screen readers hear the units in words ("million miles", "miles per second", "minutes"; "kilometres" in metric).
- Scale note, as shown (bottom-right on the live sky from 768 px up; on phones and in windows under 660 px tall, the last paragraph of the Details sheet; at every width, in the live sky's About sheet): "Heliocentric, ecliptic plane. Distances on a square-root scale; planet sizes enlarged."
- Headline sentence, first in the Details sheet. Now: "Mars is 92.1 million miles away. Its light left 8 minutes ago." Earth: "Earth is 91.4 million miles from the Sun. The sunlight reaching it left 8 minutes ago." Any other time opens with the day, and says how long the light takes: "On Thu 21 Jan 2027, Mars is 71.5 million miles away. Its light takes 6 minutes to reach Earth." (Earth: "Sunlight takes 8 minutes to reach it.") Past days read in the past tense: "On Thu 2 May 2002, Jupiter was 526.1 million miles away. Its light took 47 minutes to reach Earth." The Sun is "the Sun". Figures come from the data, in the chosen units; light time is rounded down, in whole minutes ("1 hour 16 minutes").
- Headline sentence for a spacecraft. Now: "Voyager 1 is 16.13 billion miles away. Its signal takes 24 hours 2 minutes to reach Earth." Past: "Its signal took 37 minutes to reach Earth." Days ahead: "A signal from it would take 24 hours 45 minutes to reach Earth.", since nobody can promise one. Under it, `PATH`: "Launched 5 Sep 1977. Path from JPL Horizons, fetched 23 Dec 2026. Days ahead follow its planned path, which can change." The last sentence goes once the clock is past the path's end, and the first before launch. The masthead names JPL Horizons only while a spacecraft's figures are on screen.
- About, lead: "A real-time 3D solar system explorer. Everything is where it is right now."
- About, Positions: "Computed in your browser for the second on the clock, with astronomy-engine. Each planet also faces the way it really does, except Venus, whose map is its clouds, and Jupiter and Saturn, whose maps are mosaics, so their storms aren't at their real longitudes." Then: "Distances run from centre to centre, corrected with JPL Horizons. The true distances of Uranus and Neptune are known less exactly than the last digits shown." With the Spacecraft layer on: "Spacecraft follow their paths from JPL Horizons, fetched 23 Dec 2026."
- About, Scale and motion (live sky only): the scale note, then "The Sun's surface, Earth's clouds and Jupiter's bands move faster than they really do, so you can see it. Motion, in the Layers sheet, stops them." Then: "On the loading screen, Earth is shown close to where the Sun is rising right now, but the light crosses it with the loading, not with the clock."
- Photos (Details sheet): heading `PHOTOS`. Titles are NASA's, shortened where long; under each, the year it was taken, a note where one is due ("Ultraviolet", "Radar", "Near infrared", "False color", "Enhanced color", "Colorized", "Processed color", "Color balanced as on Earth", "Rings brightened", "Faint rings brightened"), and NASA's credit. Screen readers also hear "(opens in a new tab)"; the rail's thumbnails are heard as "Photo: " and the title. If none load: "Photos didn't load." and "Try again".
- Daily table (Details sheet): heading `DAY BY DAY`, then "At 10:12 AM each day. Pick a day to move the clock there." Columns `DATE`, `FROM EARTH` (`FROM SUN` for Earth), `LIGHT TIME`; dates as "Tue 22 Dec". Screen readers also hear the year, and "today".
- Loading screen, under the date and the time: "Loading planet maps 43 %" ("Loading 43 %" on the smallest screens), then "Now". If the app can't load: "Cosmoscope didn't load." and "Reload"; without WebGL 2 it adds "It needs WebGL 2, which this browser has turned off or doesn't support."
- Sound switch: `SOUND OFF` / `SOUND ON` in the masthead (`SOUND`, underlined when on, on phones). Off until the visitor turns it on; remembered. Screen readers hear its words, "Sound off" or "Sound on" ("Sound" on phones), and whether it's pressed.
- Back to the overview, in the `SELECTED` line's place while the camera is at a body: `← SOLAR SYSTEM` (heard without the arrow).
- Motion switch, first row of the Layers sheet: `MOTION`, then `ON` or `OFF`. On until the visitor turns it off; remembered. Screen readers hear its words, "Motion on" or "Motion off", and whether it's pressed. While the system asks for reduced motion it reads `OFF`, can't be used, and says "Your device asks for reduced motion." (body text, under the switch).
- Spacecraft switch, second row of the Layers sheet: `SPACECRAFT`, then `ON` or `OFF`. Off until the visitor turns it on; remembered. When on, a list heard as "Fly to": `VOYAGER 1  16.13 B MI` (screen readers: "billion miles from Earth"), or `LOADING` until the paths are here. A craft the clock has before launch or past its path shows why instead, under its name: "Not launched until 5 Sep 1977", "Path known until 13 Mar 2033" (in the rail and Details, "Its path is known until 13 Mar 2033."). Over the list: "Distances are from Earth. Pick one to fly there." Under it: "Webb, Juno and the Mars orbiters are inside their planet's disc at this scale, so they aren't shown. One that's behind a planet is hidden until the view turns." While off: "Adds eight, from Voyager 1 to Europa Clipper, each on its real path." If the paths don't load: "Spacecraft didn't load." and "Try again".
- Light delay switch, third row of the Layers sheet: `LIGHT DELAY`, then `ON` or `OFF`. Off until the visitor turns it on; remembered. Off: "Shows the light on its way to Earth, at its real speed." On: "The line is light from Mars on its way to Earth, at its real speed. Each tick left a minute after the one ahead. It bends and seems to speed up near the Sun because distances are on a square-root scale." ("ten minutes", "an hour"; "the signal from Voyager 1"; for Earth, "sunlight").
- Watch it cross: a text button under that, and under the headline in Details. During it the clock's date line ends with the speed, `· ×60`, and the bottom line counts `LEFT MARS 3 MIN 12 S AGO`, then `REACHED EARTH AFTER 8 MIN 02 S`; on phones `LEFT 3 MIN 12 S AGO` and `CROSSED IN 8 MIN 02 S`, and the date goes without its weekday. Screen readers hear only its start ("A pulse has left Mars. The clock is running 60 times faster. Escape stops it.") and end ("It reached Earth after 8 minutes 2 seconds."). Under reduced motion, in place of the button: "The light leaving now arrives at 12:08:02 PM." (a spacecraft: "A signal leaving now"; Earth: "Sunlight leaving now"; away from now, "leaving then"; another day ends "on Sat 26 Dec 2026").
- View buttons: a group heard as "View"; glyphs `←` `→` `↑` `↓` `+` `−` (the minus is U+2212), heard as "Turn left", "Turn right", "Tilt up", "Tilt down", "Zoom in", "Zoom out".
- 3D view: heard as "Solar system at the time on the clock", role description "3D view", described by "Arrow keys turn the view. Plus and minus zoom. The Fly to list travels to a planet. The Layers sheet has the spacecraft and the light delay." Visible key hint, shown only with keyboard focus: `← → ↑ ↓ TURN · + − ZOOM` (written "← → ↑ ↓ Turn · + − Zoom", set uppercase).
- Planet labels: the selected body, the Sun and Earth carry a value. Earth, when not selected: `You are here`, after a middle dot, no tick brackets, which are kept for measured values (on screen `EARTH · YOU ARE HERE`; a label with no room for its value shows the name alone). When Earth is selected, its label shows its measured distance from the Sun in the current units, like any selected body (`EARTH ┤ 91.5 M MI ├`).
- Mars surface, rail: `← SOLAR SYSTEM`, `PERSEVERANCE`, `DRIVEN 28.14 MI`, `CLIMBED 2,073 FT` (heard as "feet higher than the landing site"; below it, `DESCENDED 64 FT`, "feet lower than the landing site"), `LIGHT TIME 7 MIN 45 S`, then `LAST REPORTED SOL 2072 · 18 DEC` (screen readers also hear the year). On another sol: `DROVE 640 FT THIS SOL`, `PARKED SINCE SOL 1183` or `AT ITS LANDING SITE`. Labels: `PERSEVERANCE ┤ SOL 2072 ├`, `LANDING SITE`. While loading: "Loading the ground"; if it fails: "The ground didn't load." and "Try again".
- Mars surface, Curiosity: the same words with its own name and figures: `CURIOSITY`, `DRIVEN 23.97 MI`, `CLIMBED 3,501 FT`. Last in each rover's rail, the way to the other: `CURIOSITY →`, `PERSEVERANCE →`.
- Mars surface, 3D view: heard as "The ground round Perseverance's route" (or Curiosity's), described by "Arrow keys turn the view. Plus and minus zoom. Zoomed out, it shows the whole route. The sol ruler moves the rover along it."
- Mars surface, clock: `SOL 2084 · MARS TIME`, then `NOW · 9:02 AM CST · 15:02 UTC` (no UTC under 768 px), or `900 SOLS AGO · 18 JUN 2024` (only the date under 360 px). Heard as "Time shown, at the rover".
- Sol ruler: labels `SOL 2075`, and `LANDING` at sol 0; `900 SOLS AGO` at its right end; `NOW`. Heard as "Sol shown": "Sol 1184, 900 sols ago, 18 Jun 2024", and ", drove" on sols it did. Described by "Arrow keys move one sol, a day on Mars, with Shift 30. Page Up and Page Down move 100. Home returns to now."
- Rover photos, rail: `NEWEST PHOTOS · SOL 2083` at now, `PHOTOS · SOL 1183` on another sol. Thumbnails are heard as "Photo: Mastcam-Z, 11:57 AM". None: "No photos to show from this sol." and `GO TO SOL 4`. Failed: as the planets', "Photos didn't load." and `TRY AGAIN`.
- Rover photos, Details: "Loading the photos", then "Picked from the raw photos Perseverance sent that sol. Raw means the colors are the camera's own: Mars isn't as green as some of them." If the rover has moved since NASA's map was last updated: "It had driven on since its last reported place, so where these were taken isn't on the map yet." Cameras: Mastcam-Z, Navigation camera, Front hazard camera, Rear hazard camera, WATSON camera, Landing camera, Descent stage camera. Under each: `SOL 1183`, `11:57 AM`, `BEFORE IT DROVE` or `ON THE WAY` where due, and NASA's credit. Last: "All raw photos from sol 1183".
- Curiosity's photos, Details: the same words as Perseverance's, with its own name. Then, where there are any: "Many from Mastcam come in gray with a small copy in color, and that color is laid over them here.", and under each of those `COLOR ADDED`. Cameras: Mastcam, Navigation camera, Hand lens camera, Landing camera, Front hazard camera, Rear hazard camera. A close-up put together from several shots carries its sol but no time, because the only time NASA gives is when it was put together.
- Curiosity's credits, About: "Route and photos: NASA/JPL-Caltech, the color ones with MSSS."
- About, This view (Mars surface only): "The ground is measured, not drawn: heights every 20 metres (40 on phones) from stereo pictures taken in orbit, at true scale. The picture on it is black and white, tinted with Mars's color, and the light falls from where the Sun is there at the time on the clock. A little of the afternoon it was taken in is still in it." (Curiosity's goes on: "It's joined from several, and a faint edge shows where some of them meet.") Then: "Perseverance and its route are where NASA's rover map last put them. On a sol it drove, it's shown where it stopped. The rover is far too small to see from here, so it's marked with a square." Then: "A sol is a day on Mars: 24 hours 40 minutes of ours. They're counted from the landing, and the big clock splits each into 24 hours of its own, as the mission's does. Drag the ruler, or pick a place on the route, to go back to another sol at the same time of day. Taller ticks are sols it drove." Then the credits, USGS and NASA/JPL-Caltech/MSSS, and "Route and photos: NASA/JPL-Caltech, the photos with those who run each camera."
- Link names: `GO TO SURFACE →` and `← SOLAR SYSTEM`: the arrows are for the eye only; screen readers hear "Go to surface" and "Solar system".
- No JavaScript (the `noscript` fallback): "A real-time 3D solar system explorer built on NASA/JPL open data. The planets' positions are computed in your browser, so it needs JavaScript turned on." Then the disclaimer line: "Not affiliated with or endorsed by NASA."
- Form success:
- Form error:
- 404:
- Empty states:
