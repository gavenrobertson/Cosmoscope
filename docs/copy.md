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
| Positions | JPL Horizons API, computed per request | Checked live 2026-12-14 |
| Mars photos | NASA raw-image feed (Perseverance; sol 2068 on 2026-12-14) | Checked live 2026-12-14 |
| Mission/planet photos | NASA Image and Video Library (public domain, credit "NASA" / "NASA/JPL-Caltech") | Checked live 2026-12-14 |
| Not used | api.nasa.gov Mars Rover Photos API (archived by NASA) | api.nasa.gov banner |
| Affiliation | Independent. **Not affiliated with or endorsed by NASA.** Must be said in the footer | NASA media guidelines |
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
- Units: imperial by default, metric on request. Switch: `MI · KM`, the chosen one underlined; screen readers hear it as the group "Distance units" with "Mi" and "Km" pressed or not.
- Readout formats: distance as on the scene labels (`97.6 M MI`, `2.51 B MI`; metric `157.1 M KM`, `1.36 B KM`); light time `8 MIN 44 S` under an hour, `1 H 15 MIN` from an hour up, rounded down like elapsed time (`MIN`, never `M`, so it can't read as million); range rate in mi/s (km/s in metric) with two decimals under 1 (`0.11`) and one from there up, a space between every value and its unit. Screen readers hear the units in words ("million miles", "miles per second", "minutes"; "kilometres" in metric).
- About, scale note: square-root distances, enlarged planets, and surface motion (Sun, clouds, bands) sped up so you can see it. Final wording when the About copy is written.
- About, maps: Jupiter's and Saturn's band maps are mosaics, so their storms (the Great Red Spot among them) aren't placed at their real longitudes; the globes themselves turn on System III. Final wording when the About copy is written.
- Sound switch: `SOUND OFF` / `SOUND ON` in the masthead (`SOUND`, underlined when on, on phones). Off until the visitor turns it on; remembered. Screen readers hear it as "Sound", pressed or not pressed.
- No JavaScript (the `noscript` fallback): "A real-time 3D solar system explorer built on NASA/JPL open data. The planets' positions are computed in your browser, so it needs JavaScript turned on." Then the disclaimer line: "Not affiliated with or endorsed by NASA."
- Form success:
- Form error:
- 404:
- Empty states:
