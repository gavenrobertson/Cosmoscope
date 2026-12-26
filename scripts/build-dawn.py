"""Draws the loading screen's Earth (docs/plans/loading-screen.md) from the maps the globe itself uses.

Eleven views round the globe, so that all year the Sun is within about two hours of rising in the nearest. Each by
night and by day, cut wide (768 px up) and tall (phones); and the Sun's glow. index.html picks the view; its list
must match VIEWS. Needs the sources that scripts/build-textures.mjs downloads into .cache/texture-src.

  python3 scripts/build-dawn.py [view ...]
"""
import os
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC, OUT = os.path.join(ROOT, ".cache/texture-src/"), os.path.join(ROOT, "public/dawn/")

# name: longitude at the middle, latitude the eye falls on. South of the equator the globe tips the other way.
VIEWS = {
    "europe": (12, 39), "gulf": (50, 32), "india": (80, 24), "china": (114, 32), "australia": (147, -28),
    "newzealand": (172, -24), "hawaii": (-145, 24), "west": (-112, 36), "east": (-80, 36), "brazil": (-43, -14),
    "africa": (-3, 12),
}
# cut: width, height, the globe's radius, sky above its edge, all in pixels; then WebP quality by night and by day.
CUTS = {"wide": (1920, 730, 1824, 67, 74, 46), "tall": (840, 933, 1026, 56, 68, 38)}
# The tall cut reaches much further south: here it would end in Antarctica, a flat white shape.
TALL_LAT = {"australia": -10, "newzealand": -16}
# How much of the clouds' thinnest veil goes: it ends in straight lines where the map's satellite passes meet.
VEIL = {"west": 0.3, "east": 0.2}
EYE = 53  # degrees from the middle of the globe up to that latitude

BLUE = np.array([0.22, 0.5, 1.0], np.float32)  # Rayleigh-scattered light, as in the scene's air shell


def tex(name, w):
    im = Image.open(SRC + name)
    im.draft("RGB", (w, w // 2))
    return (np.asarray(im.convert("RGB").resize((w, w // 2), Image.LANCZOS)).astype(np.float32) / 255) ** 2.2


def sample(t, u, v):
    h, w = t.shape[:2]
    x, y = (u % 1) * w - 0.5, np.clip(v * h - 0.5, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[..., None].astype(np.float32), (y - y0)[..., None].astype(np.float32)
    x1, y1 = (x0 + 1) % w, np.minimum(y0 + 1, h - 1)
    x0 %= w
    return (t[y0, x0] * (1 - fx) + t[y0, x1] * fx) * (1 - fy) + (t[y1, x0] * (1 - fx) + t[y1, x1] * fx) * fy


def save(name, rgb, alpha, quality, alpha_quality=80):
    out = np.dstack([np.clip(rgb, 0, 1) ** (1 / 2.2), alpha])
    Image.fromarray((out * 255 + 0.5).astype("uint8")).save(OUT + name + ".webp", quality=quality, alpha_quality=alpha_quality, method=6)


def earth(view, cut, maps):
    lon, lat = VIEWS[view]
    if cut == "tall":
        lat = TALL_LAT.get(view, lat)
    W, H, R, sky, q_night, q_day = CUTS[cut]
    x, y = np.meshgrid((np.arange(W) + 0.5 - W / 2) / R, (R + sky - (np.arange(H) + 0.5)) / R)
    r = np.hypot(x, y)
    z = np.sqrt(np.clip(1 - r * r, 0, 1))
    tip = np.radians(lat - EYE)
    Y, Z = y * np.cos(tip) + z * np.sin(tip), z * np.cos(tip) - y * np.sin(tip)
    u, v = (np.radians(lon) + np.arctan2(x, Z)) / (2 * np.pi) + 0.5, 0.5 - np.arcsin(np.clip(Y, -1, 1)) / np.pi
    lights, ground, cloud = (sample(m, u, v) for m in maps)
    veil = VEIL.get(view, 0.08)
    cloud = np.clip((cloud[..., :1] ** (1 / 2.2) - veil) / (1 - veil), 0, 1) ** 1.5
    disc = np.clip((1 - r) * R + 0.5, 0, 1)[..., None]
    air = np.exp(-np.clip(r - 1, 0, None)[..., None] / 0.0085) * (1 - disc)
    mu = z[..., None]
    haze = np.exp(-mu / 0.16)

    day = (np.minimum(ground * 1.25, 0.6 + ground * 0.3) * (1 - cloud * 0.85) + cloud * 0.9) * (0.35 + 0.75 * np.clip(mu * 1.2 + 0.25, 0, 1))
    day = (day * (1 - haze * 0.75) + BLUE * haze * 0.75) * disc + BLUE * air * 0.85
    # Snow shines in Black Marble as if it were lit: far from the equator, where the day map is white, it's moonlight instead.
    snow = np.clip((ground.min(-1, keepdims=True) - 0.12) / 0.25, 0, 1) * np.clip((np.abs(0.5 - v)[..., None] * 180 - 45) / 8, 0, 1)
    lamps = np.clip(lights.max(-1, keepdims=True) * 1.9 - 0.05, 0, 1) * (1 - cloud * 0.45)
    # Only what's bright enough to be a town keeps its light; bare desert, which shines in the same map, is dimmed.
    lamps = lamps * (0.3 + 0.7 * np.clip((lamps - 0.12) / 0.25, 0, 1)) * np.where(lamps > 0.75, 1, 1 - snow)
    night = lamps * (np.array([1.0, 0.62, 0.28]) * (1 - lamps) + np.array([1.0, 0.82, 0.55]) * lamps) + np.clip(lights - 0.012, 0, 0.05) * 0.3 * (1 - cloud * 0.5) * (1 - snow)
    # Moonlight on snow and cloud, so an ocean at night isn't a black hole.
    night = night + snow * (1 - cloud) * np.array([0.008, 0.011, 0.018])
    night = (night + cloud * np.array([0.010, 0.013, 0.021])) * disc + BLUE * (haze * disc + air) * 0.06

    # The air outside the disc is light over whatever sky is behind it: its brightness becomes its opacity.
    fade = np.clip((np.arange(H) + 0.5) / (sky * 0.8), 0, 1)[:, None, None] ** 2
    for name, rgb, quality in (("night", night, q_night), ("day", day, q_day)):
        rgb = np.clip(rgb, 0, 1) * (disc + (1 - disc) * fade)
        # By night only from 10 px out: as full-bright blue, nearly clear, it bled a dotted line into the globe's edge.
        share = (1 if name == "day" else np.clip((r - 1) * R / 10, 0, 1)[..., None]) / 2.2
        alpha = np.clip(disc + (1 - disc) * rgb.max(-1, keepdims=True) ** share, 0, 1)
        save(f"{view}-{name}-{cut}", rgb / np.maximum(np.where(disc > 0.5, 1, alpha**2.2), 1e-4), alpha[..., 0], quality)


def glow(n=360):
    c = (np.arange(n) + 0.5) / n * 2 - 1
    r = np.hypot(*np.meshgrid(c, c))
    core, edge = np.clip((0.045 - r) / 0.012, 0, 1), np.clip(1 - r, 0, 1) ** 2
    a = np.clip(core + 0.85 * np.exp(-r / 0.075) + 0.34 * np.exp(-r / 0.3) * edge, 0, 1)
    a = np.where((a > 0) & (a < 0.2), np.clip(a + (np.random.default_rng(1).random(a.shape) - 0.5) / 128, 0, 1), a)  # or it shows as rings
    warm = np.clip(r / 0.3, 0, 1)[..., None]
    rgb = np.array([1.0, 0.9, 0.74]) * (1 - warm) + np.array([1.0, 0.3, 0.07]) * warm
    save("sun", rgb, a, 80, 100)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    # October: the ground half way between its summer and winter, and little snow either side of the equator.
    maps = [tex("blackmarble-2016.jpg", 10800), tex("bmng-10.jpg", 10800), tex("sss-earth-clouds.jpg", 8192)]
    if len(sys.argv) == 1:
        glow()
    for view in sys.argv[1:] or VIEWS:
        for cut in CUTS:
            earth(view, cut, maps)
