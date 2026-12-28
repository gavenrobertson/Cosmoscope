"""Draws the planet list's small globes (docs/plans/planet-picker.md) from the maps the scene's own globes use.

One strip, public/globes.webp, in the list's order. Needs the sources that scripts/build-textures.mjs downloads into
.cache/texture-src.

  python3 scripts/build-globes.py
"""
import os

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, ".cache/texture-src/")
CELL, OVER = 72, 4  # four device pixels to each of the list's 18; drawn larger, then brought down

# name: map, longitude at the middle, tilt of the pole towards us, brightness
BODIES = [
    ("Sun", None, 0, 0, 1), ("Mercury", "sss-mercury.jpg", 20, 10, 1.5), ("Venus", "sss-venus-atmosphere.jpg", 0, 10, 1.1),
    ("Earth", "bmng-07.jpg", 10, 18, 1.7), ("Mars", "sss-mars.jpg", -60, 10, 1.25), ("Jupiter", "sss-jupiter.jpg", -40, 4, 1.15),
    ("Saturn", "sss-saturn.jpg", 0, 20, 1.15), ("Uranus", "sss-uranus.jpg", 0, 20, 1.1), ("Neptune", "sss-neptune.jpg", 0, 20, 1.25),
]
LIGHT = np.array([-0.45, 0.45, 0.77])


def tex(name):
    im = Image.open(SRC + name)
    im.draft("RGB", (1024, 512))
    return (np.asarray(im.convert("RGB").resize((720, 360), Image.LANCZOS)).astype(np.float32) / 255) ** 2.2


def draw(name, src, lon, tilt, gain):
    n = CELL * OVER
    y, x = np.mgrid[0:n, 0:n]
    x, y = (x + 0.5) / n * 2 - 1, 1 - (y + 0.5) / n * 2
    out = np.zeros((n, n, 4), np.float32)
    r = 0.6 if name == "Saturn" else 0.92
    X, Y = x / r, y / r
    on = X * X + Y * Y < 1
    Z = np.sqrt(np.clip(1 - X * X - Y * Y, 0, 1))
    if src is None:  # the scene's Sun: an orange photosphere, darker to the limb
        rgb = np.array([1.0, 0.2, 0.02]) + np.array([0, 0.62, 0.42]) * Z[..., None] ** 2
    else:
        t = np.radians(tilt)
        py, pz = Y * np.cos(t) + Z * np.sin(t), Z * np.cos(t) - Y * np.sin(t)
        lat, lng = np.arcsin(np.clip(py, -1, 1)), np.arctan2(X, pz) + np.radians(lon)
        m = tex(src)
        rgb = m[np.clip(((0.5 - lat / np.pi) * 360).astype(int), 0, 359), ((lng / (2 * np.pi) + 0.5) * 720).astype(int) % 720]
        if name == "Earth":
            c = tex("sss-earth-clouds.jpg")[np.clip(((0.5 - lat / np.pi) * 360).astype(int), 0, 359), ((lng / (2 * np.pi) + 0.5) * 720).astype(int) % 720, :1]
            rgb = rgb + (0.75 - rgb) * np.clip(c * 1.4, 0, 1) + np.array([0.0, 0.015, 0.05])
        lit = np.clip(X * LIGHT[0] + Y * LIGHT[1] + Z * LIGHT[2], 0, 1)
        rgb = rgb * (0.12 + 1.05 * lit[..., None]) * gain
    out[..., :3] = np.where(on[..., None], rgb, 0)
    out[..., 3] = on
    if name == "Saturn":
        ring = np.asarray(Image.open(SRC + "sss-saturn-ring.png").convert("RGBA").resize((400, 1), Image.LANCZOS)).astype(np.float32)[0] / 255
        lean = np.radians(12)
        u, v = x * np.cos(lean) - y * np.sin(lean), x * np.sin(lean) + y * np.cos(lean)
        d = np.hypot(u, v / 0.3) / 0.98
        k = (d - 0.55) / 0.45
        s = ring[np.clip(k * 399, 0, 399).astype(int)]
        a = s[..., 3] * ((k > 0) & (k < 1)) * ~(on & (v > 0))
        out[..., :3] = out[..., :3] * (1 - a[..., None]) + (s[..., :3] ** 2.2) * 1.2 * a[..., None]
        out[..., 3] = np.maximum(out[..., 3], a)
    small = out.reshape(CELL, OVER, CELL, OVER, 4)
    w = small[..., 3:]
    rgb = (small[..., :3] * w).sum((1, 3)) / np.maximum(w.sum((1, 3)), 1e-6)
    return np.concatenate([np.clip(rgb, 0, 1) ** (1 / 2.2), w.mean((1, 3))], -1)


strip = np.concatenate([draw(*b) for b in BODIES], 1)
out = os.path.join(ROOT, "public/globes.webp")
Image.fromarray((strip * 255 + 0.5).astype(np.uint8), "RGBA").save(out, quality=88, method=6)
print(out, os.path.getsize(out), "bytes")
