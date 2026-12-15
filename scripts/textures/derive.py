"""Normal maps from elevation: python3 derive.py <mola|mercury> <src> <out.png>

Output: tangent-space normals as 8-bit RGB, equirectangular, 180°W at the left edge,
north up. R = east, G = north, B = up. Relief is exaggerated per body (8-bit normals
can't hold real slopes at this scale; the About sheet says so): x3 on Mars, x1.5 on
Mercury, whose DEM is five times sharper, so its crater rims are already steep.
"""
import sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
EXAGGERATION = {"mola": 3.0, "mercury": 1.5}
# Widen the east-slope stencil toward the poles (see normals()). Mercury's model is noisy near its
# poles; MOLA's polar tracks are dense, so its polar rows hold real detail and keep a 1-pixel stencil.
WIDEN_AT_POLES = {"mola": False, "mercury": True}
OUT_W = 8192


def load(mode, src):
    if mode == "mola":
        # MOLA MEGDR, 16 px/deg, 0°E at the left edge, metres above the areoid.
        h = np.fromfile(src, dtype=">i2").reshape(2880, 5760).astype(np.float32)
        return np.roll(h, h.shape[1] // 2, axis=1), 3396190.0
    if mode == "mercury":
        # USGS MESSENGER DEM 665 m, -180..180, metres from 2439.4 km.
        import tifffile
        h = tifffile.imread(src).astype(np.float32)
        h[h < -20000] = 0  # nodata
        return h, 2439400.0
    raise SystemExit(f"unknown mode {mode}")


def resize(h, w):
    if h.shape[1] == w:
        return h
    return np.asarray(Image.fromarray(h, mode="F").resize((w, w // 2), Image.Resampling.LANCZOS))


def normals(h, radius, exaggeration, widen):
    rows, cols = h.shape
    lat = (0.5 - (np.arange(rows) + 0.5) / rows) * np.pi
    cos = np.maximum(np.cos(lat), 1e-3)
    # With widen, the east slope uses a stencil that grows toward the poles, so samples stay about
    # one equator pixel apart on the ground. A 1-pixel stencil there divides DEM noise by cos(lat),
    # which shows as a starburst around the pole.
    k = np.clip(np.round(1 / cos), 1, cols // 8).astype(int) if widen else np.ones(rows, int)
    dh_east = np.empty_like(h)
    for kk in np.unique(k):
        r = k == kk
        dh_east[r] = (np.roll(h[r], -kk, 1) - np.roll(h[r], kk, 1)) / (2 * kk * (2 * np.pi * radius / cols) * cos[r][:, None])
    dy = np.pi * radius / rows
    north = np.vstack([h[:1], h[:-1]])
    south = np.vstack([h[1:], h[-1:]])
    dh_north = (north - south) / (2 * dy)
    n = np.dstack([-exaggeration * dh_east, -exaggeration * dh_north, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.round((n * 0.5 + 0.5) * 255).astype(np.uint8)


mode, src, out = sys.argv[1:4]
h, radius = load(mode, src)
h = resize(h, min(OUT_W, h.shape[1]))
Image.fromarray(normals(h, radius, EXAGGERATION[mode], WIDEN_AT_POLES[mode]), "RGB").save(out, compress_level=1)
print(f"{out}: {h.shape[1]}x{h.shape[0]}")
