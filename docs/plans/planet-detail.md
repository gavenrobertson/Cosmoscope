# Plan: high-resolution planets

Owner's request (2026-12-15): "I want the models of planets to be very detailed and high resolution."

## Goal
Fly to any planet and see a sharp, real surface, with no smear or blur at the default close-up on a 1440 px screen at 2× or on a phone. Real relief should show at the terminator, and lighting should look like the planet does in NASA photos. This serves the primary action, "Fly the live system": the payoff of every flight is the close-up.

## What the screen can show (why 8k is the ceiling for now)
The default close-up puts the camera 5 radii from the planet's center, with a 38° field of view. There, the disk fills about 61% of the screen height.
- **Desktop, 1440×900 at 2×:** the disk is about 1090 device pixels across. An 8k map gives about **2.4 texels per pixel** at the disk's center; a 4k map gives 1.2. The current 2k map gives 0.6, which is why close-ups look soft today.
- **Phone, 375×812 at 2× (portrait framing is farther out):** the disk is about 730 px. A 4k map gives 1.8 texels per pixel, an 8k map 3.6.
- **Zoom limit:** an 8k map stays at or above 1 texel per pixel down to about 3 radii from center on desktop. A 4k map holds down to about 4.6 radii on a phone. Closer than that, any single global map turns soft.
- **So:** 8k is right for this view. Zooming to the ground needs streamed tiles, the way map apps do it (see Open questions).

## Approach

### 1. Texture pipeline: `scripts/build-textures.mjs`
- Downloads the sources below, then resizes each map to three tiers:
  - 1k: every body in the overview
  - 4k: the selected body on phones, or on desktops that can't take 8k
  - 8k: the selected body on desktops and capable phones
- Encodes everything to **KTX2**:
  - ETC1S for color, night and cloud maps
  - UASTC for normal maps, capped at 4k
- The GPU keeps KTX2 compressed. An 8k JPEG decodes to about 170 MB of GPU memory with mipmaps; the same map as KTX2 takes about 21–43 MB.
- Writes `public/textures/<body>/<map>-<tier>.ktx2` plus a `manifest.json`. Gitignored, like now.
- Skips any output that is newer than its source, so a rebuild only redoes what changed.
- **Measured in a scratchpad test** (Mars color map):
  - 2k: 0.41 MB in 5 s
  - 8k: 5.77 MB in 90 s
  - Needs `ktx2-encoder` pinned to 0.5.4, because 0.6.0 refuses inputs over 12 megapixels.

### 2. Sources (all checked and reachable from the build machine, 2026-12-15)

| Body | Color | Relief (normal map) | Other | License |
|---|---|---|---|---|
| Earth | NASA Blue Marble Next Generation, **this month's map** (December has the real snow cover), 21600 px | Solar System Scope 8k normal | NASA Black Marble 2016 night lights; Solar System Scope 8k clouds and ocean mask | NASA public domain; Solar System Scope CC BY 4.0 |
| Mars | Solar System Scope 8k (from Viking) | NASA MOLA elevation, 16 px per degree (PDS) | | CC BY 4.0; public domain |
| Mercury | Solar System Scope 8k (from MESSENGER) | USGS MESSENGER elevation, 665 m (530 MB download, optional) | | CC BY 4.0; public domain |
| Venus | Solar System Scope 4k cloud deck (the largest made; Venus shows no surface in visible light) | | | CC BY 4.0 |
| Jupiter, Saturn | Solar System Scope 8k (from Cassini) | | Saturn ring color and alpha, 8k | CC BY 4.0 |
| Uranus, Neptune | Solar System Scope 2k. Voyager 2 saw almost no detail, so nothing better exists. | | | CC BY 4.0 |
| Sun | Solar System Scope 8k | | | CC BY 4.0 |

### 3. Loading
- three.js `KTX2Loader` (its transcoder copied to `public/basis/`). The transcoding runs in a worker, so the page doesn't stall.
- **On first load:** only the 1k tier, about 2 MB for all nine bodies, against about 6 MB of 2k JPEGs today. First paint gets faster.
- **On a flight:** the selected body's high tier starts loading at once.
  - The textures are uploaded to the GPU before they're swapped in, so there is no hitch.
  - The 1k map shows until the high tier is ready; the swap is a straight cut.
- **Choosing the tier:** 8k when the GPU's max texture size is at least 8192 and (where the browser reports it) device memory is at least 4 GB; otherwise 4k.
- **Memory:** high-tier sets stay loaded for the last two bodies visited; older ones are freed.
- **Zoom:** the closest zoom is clamped to the loaded tier (about 3 radii at 8k, 4.6 at 4k), so the surface never goes soft.

### 4. Shading: what makes it read as detailed

**Relief**
- Normal maps on Earth, Mars and Mercury, so mountains and craters cast light and shade along the terminator.

**Earth**
- Sun glint on the oceans only (from the ocean mask).
- Cloud shadows on the ground.
- 8k clouds.
- An atmosphere shell in place of today's simple edge glow: haze at the limb, a faint blue tint over the day side, and a warm band along the terminator.

**Rocky planets (Mercury, Mars)**
- Moon-like lighting (Lommel–Seeliger), so the disk stays bright out to the limb, as in real photos. Today's plain shading darkens the edge too much.

**Gas giants and the Sun**
- Limb darkening, so the edges fall off the way they do in photos.

**Saturn**
- The rings cast a shadow on the planet, and the planet casts one on the rings. Both are computed exactly in the shader.
- Rings look different from their lit and unlit sides.
- The ring mesh goes from 160 to 512 segments.

**Geometry**
- The selected body uses a 256×128 sphere; the others stay at 64×32 (this is the phone budget).

**Filtering**
- The GPU's maximum anisotropic filtering instead of a fixed 8.

### 5. Credits and docs
- The About sheet's Credits placeholder becomes a list of the sources in the table above.
- DESIGN.md, 3D rendering section:
  - The Textures line becomes "1k overview; 8k selected body (4k on devices without 8k support); KTX2."
  - The phone budget drops "no texture over 4096 px" in favor of the capability check.

## Files touched
- `scripts/build-textures.mjs` (new; replaces `scripts/fetch-textures.sh`), `package.json` (`textures` script, `ktx2-encoder@0.5.4` and `sharp` as dev dependencies)
- `src/scene/textures.ts` (new: KTX2 loader, tier choice, two-body cache)
- `src/scene/looks.ts` (maps per body, materials)
- `src/scene/shaders/` (new: Earth, rocky, gas giant, Saturn ring, atmosphere)
- `src/scene/Body.tsx` (detail swap, segment count), `src/scene/CameraRig.tsx` (zoom clamp)
- `src/views/LiveSky.tsx` (credits list), `docs/DESIGN.md`, `docs/brief.md` (sources)

## Risks / open questions
- **Zoom to the ground. Your call.** This plan caps at 8k, which is sharp at the default close-up and down to about 3 radii. Going to street-level detail on Earth or Mars means streaming tiles onto a cube-shaped sphere, like a map app. That's a much bigger build. I'd do it after V1, if at all. The Mars surface view already covers Jezero crater up close.
- **Build time:** about 90 s for each 8k map, so a full build takes about 15–20 min. Cached afterwards.
- **Deploy limits:** Cloudflare caps each static file at 25 MiB. The 8k color maps are about 6 MB, and normal maps stay at 4k, so everything fits. If anything outgrows that, it moves to R2.
- **Mercury relief:** needs a 530 MB one-time download. If that's too heavy, Mercury ships without relief.
- **Seams:** the 0°/360° longitude seam has to stay invisible with mipmapping. I'll check it in close-ups.
- **Phones:** 8k on capable phones has to hold 30 fps. If it doesn't, phones stay on 4k.

## Done when
- [ ] Close-ups of all nine bodies at 1440 px at 2×, each next to a reference NASA photo (Earth from DSCOVR/EPIC, Mars from Hubble, Jupiter from Juno, Saturn from Cassini), reviewed and flaws fixed. *Close-ups of Mercury, Venus, Earth, Mars, Jupiter and Saturn reviewed and fixed (not yet Uranus, Neptune, the Sun); checked against features (Olympus Mons, Hellas, Korolev crater, Cassini Division), not yet laid side by side with reference photos.*
- [x] Screenshots at 375 / 768 / 1440 reviewed, flaws fixed. *Fixed: at 768 px the planet sat under the rail (scene shift now clears the rail's width). Fixed after: in close-ups the masthead and rail text lost contrast against bright cloud; UI over the selected planet now gets a solid backing (DESIGN.md, Backing over a planet).*
- [x] No visible seam at 0°/360° longitude and none at the poles. *Earth, Mars and Mercury checked with the 180° meridian in sunlight and over the lit pole. Fixed a starburst at Mercury's pole (polar stencil and a 3° relief fade).*
- [ ] First load: textures total 2.5 MB or less. Swapping in the high tier causes no frame over 50 ms (measured). *First load 1.4 MB, passes. Frame stalls can't be measured in software rendering (every frame takes 500 ms or more); needs a real GPU.*
- [ ] Desktop at 1440×900, 2×, Earth selected: 60 fps. Phone emulation: 30 fps or better. GPU memory under 300 MB, from `renderer.info`. *fps not measurable here (as above). GPU memory, estimated from transcoded sizes and buffer sizes with Earth and Mars both at 8k: about 311 MB, down from 415. The largest single item is the multisampled HDR target (124 MB at 2880×1800).*
- [x] `scripts/slop-scan.sh` clean; reduced motion still respected
- [x] Every texture source credited in the About sheet
