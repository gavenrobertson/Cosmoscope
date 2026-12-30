"""Builds the Mars surface's ground (docs/plans/mars-surface.md) into public/mars. Perseverance's route on it is
scripts/build-route.mjs's.

  python3 scripts/build-mars.py    the two USGS files (46 MB) are kept in .cache/mars

Needs numpy, pillow and tifffile.

ground-20.bin, ground-40.bin  heights every 20 m, and every 40 m for phones: gzip of 16-bit steps of 0.1 m, each
                              row as differences from the point before, low bytes then high bytes
picture-6.webp, -11.webp      the ground picture at 6 m, and at 11 m for phones, with the shading of the afternoon it
                              was taken in divided out, so the page can light the ground from where the Sun is now
ground.json                   sizes, and where the corner is (worker/route.ts has them too)
"""
import gzip
import json
import os
import urllib.request

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CACHE, OUT = os.path.join(ROOT, ".cache/mars"), os.path.join(ROOT, "public/mars")
USGS = "https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/mars2020_trn/CTX/"
FILES = {
    "heights.tif": USGS + "JEZ_ctx_B_soc_008_DTM_MOLAtopography_DeltaGeoid_20m_Eqc_latTs0_lon0.tif",  # doi.org/10.5066/P906QQT8
    "picture.tif": USGS + "JEZ_ctx_B_soc_008_orthoMosaic_6m_Eqc_latTs0_lon0.tif",  # doi.org/10.5066/P9GV1ND3, CC0
}
RADIUS = 3396190  # metres, of the sphere both maps are drawn on
X0, Y0 = 4573663.250853, 1109693.140188  # their corner, in metres east and north
STEP = 20
COLS, ROW0, ROWS = 1100, 300, 900  # the part kept: 22 by 18 km round the route
Y0 -= ROW0 * STEP
# Both maps measure east along the equator, so the ground there is this much wider than it is.
MID = (Y0 - ROWS * STEP / 2) / RADIUS
SQUEEZE = float(np.cos(MID))


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=120).read()


def save(name, data):
    path = os.path.join(OUT, name)
    with open(path, "wb") as f:
        f.write(data)
    print(f"{name}  {len(data) / 1000:.0f} KB")


def pack(h, low):
    q = np.round((h - low) * 10).astype(np.int32)
    d = np.diff(q, axis=1, prepend=0)
    d[1:, 0] = np.diff(q[:, 0])  # each row starts from the start of the one above
    d = d.astype("<i2").tobytes()
    return gzip.compress(d[0::2] + d[1::2], 9, mtime=0)


def ground():
    import tifffile

    os.makedirs(CACHE, exist_ok=True)
    for name, url in FILES.items():
        path = os.path.join(CACHE, name)
        if not os.path.exists(path):
            print("downloading", name)
            data = get(url)
            with open(path, "wb") as f:
                f.write(data)
    h = tifffile.imread(os.path.join(CACHE, "heights.tif")).astype(np.float64)[ROW0:ROW0 + ROWS, :COLS]
    low = float(np.floor(h.min()))
    save("ground-20.bin", pack(h, low))
    half = h.reshape(ROWS // 2, 2, COLS // 2, 2).mean((1, 3))
    save("ground-40.bin", pack(half, low))

    # The picture's own light: its brightness follows how much the ground leans east and south (about a quarter of
    # all its contrast does), so that part is worked out from the heights and divided out.
    top, high, wide = ROW0 * STEP // 6, ROWS * STEP // 6, COLS * STEP // 6
    pic = tifffile.imread(os.path.join(CACHE, "picture.tif"))[top:top + high, :wide].astype(np.float32)
    south, east = np.gradient(h, STEP, STEP * SQUEEZE, axis=(0, 1))
    up = 1 / np.sqrt(1 + east**2 + south**2)
    lean = np.stack([-east * up, -south * up, np.ones_like(up)], -1)
    small = np.asarray(Image.fromarray(pic).resize((COLS, ROWS), Image.BOX))
    fit, *_ = np.linalg.lstsq(lean.reshape(-1, 3), small.ravel(), rcond=None)
    light = (lean @ fit) / small.mean()
    print("light in the picture, east, south, level:", np.round(fit, 1))
    light = np.asarray(Image.fromarray(light.astype(np.float32)).resize((wide, high), Image.BICUBIC))
    flat = np.clip(pic / np.clip(light, 0.45, 1.8), 1, 255).astype(np.uint8)
    for name, w in (("picture-6.webp", wide), ("picture-11.webp", 2048)):
        path = os.path.join(OUT, name)
        im = Image.fromarray(flat)
        if w != wide:
            im = im.resize((w, round(high * w / wide)), Image.LANCZOS)
        im.convert("RGB").save(path, quality=82, method=6)
        print(f"{name}  {im.size}  {os.path.getsize(path) / 1000:.0f} KB")
    save("ground.json", json.dumps({"cols": COLS, "rows": ROWS, "low": low, "step": [round(STEP * SQUEEZE, 4), STEP], "east": X0, "north": Y0, "radius": RADIUS}).encode())


os.makedirs(OUT, exist_ok=True)
ground()
