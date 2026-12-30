"""Builds the ground of the two Mars surfaces (docs/plans/mars-surface.md, curiosity.md) into public/mars: jezero for
Perseverance, gale for Curiosity. Their routes on it are scripts/build-route.mjs's.

  python3 scripts/build-mars.py [jezero] [gale]    what's downloaded is kept in .cache/mars: 46 MB for Jezero. Gale's
                                                   maps are 58 GB, so only rows of them are read, averaged on the way
                                                   (1.4 GB over the network, a few minutes)

Needs numpy, pillow and tifffile.

ground-20.bin, ground-40.bin  heights every 20 m, and every 40 m for phones: gzip of 16-bit steps of 0.1 m, each
                              row as differences from the point before, low bytes then high bytes
picture-6.webp, -11.webp      the ground picture at 6 m, and at 11 m for phones, with the shading of the afternoon it
                              was taken in divided out, so the page can light the ground from where the Sun is now
ground.json                   sizes, and where the corner is (worker/route.ts has them too)
"""
import gzip
import http.client
import json
import os
import struct
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CACHE, PUBLIC = os.path.join(ROOT, ".cache/mars"), os.path.join(ROOT, "public/mars")
USGS = "https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/"
JEZERO = {
    "heights.tif": USGS + "mars2020_trn/CTX/JEZ_ctx_B_soc_008_DTM_MOLAtopography_DeltaGeoid_20m_Eqc_latTs0_lon0.tif",  # doi.org/10.5066/P906QQT8
    "picture.tif": USGS + "mars2020_trn/CTX/JEZ_ctx_B_soc_008_orthoMosaic_6m_Eqc_latTs0_lon0.tif",  # doi.org/10.5066/P9GV1ND3, CC0
}
# astrogeology.usgs.gov/search/map/mars_msl_gale_merged_dem_1m and ..._orthophoto_mosaic_25cm: no use constraints, credit the authors
GALE_HEIGHTS, GALE_PICTURE = USGS + "MSL_Gale_DEM_Mosaic_1m_v3.tif", USGS + "MSL_Gale_Orthophoto_Mosaic_25cm_v3.tif"
RADIUS = 3396190  # metres, of the sphere all four maps are drawn on
STEP = 20


def get(url, first=None, size=None):
    headers = {"User-Agent": "Mozilla/5.0"}
    if first is not None:
        headers["Range"] = f"bytes={first}-{first + size - 1}"
    for tries in range(6):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=120).read()
            if size is None or len(data) == size:
                return data
        except (OSError, http.client.HTTPException):
            if tries == 5:
                raise
    raise OSError(f"{url}: cut short")


def pack(h, low):
    q = np.round((h - low) * 10).astype(np.int32)
    d = np.diff(q, axis=1, prepend=0)
    d[1:, 0] = np.diff(q[:, 0])  # each row starts from the start of the one above
    if abs(d).max() > 32767:
        raise ValueError("a step too high for 16 bits")
    d = d.astype("<i2").tobytes()
    return gzip.compress(d[0::2] + d[1::2], 9, mtime=0)


def jezero():
    """Heights every 20 m and the picture at 6 m, 22 by 18 km round the route, and their corner in metres east and north."""
    import tifffile

    for name, url in JEZERO.items():
        path = os.path.join(CACHE, name)
        if not os.path.exists(path):
            print("downloading", name)
            data = get(url)
            with open(path, "wb") as f:
                f.write(data)
    cols, row0, rows = 1100, 300, 900
    h = tifffile.imread(os.path.join(CACHE, "heights.tif")).astype(np.float64)[row0:row0 + rows, :cols]
    top, high, wide = row0 * STEP // 6, rows * STEP // 6, cols * STEP // 6
    pic = tifffile.imread(os.path.join(CACHE, "picture.tif"))[top:top + high, :wide].astype(np.float32)
    return h, pic, 4573663.250853, 1109693.140188 - row0 * STEP


def gale():
    """The same for 20 by 24 km of Gale, from the dunes' north side to the lower slopes of Mount Sharp."""
    cols, rows, high, wide = 1000, 1200, 4000, 3333
    x0, y0 = 8127993.492786 + 6000, -244781.075189 - 23200
    kept = os.path.join(CACHE, "gale.npz")
    if not os.path.exists(kept):
        def read(url, table, line, kind, first, n, wanted, average):
            """Rows of a map that isn't compressed, each cut to its columns and averaged."""
            start = struct.unpack("<Q" if table[1] else "<I", get(url, table[0], 8 if table[1] else 4))[0]
            unit = np.dtype(kind).itemsize
            with ThreadPoolExecutor(24) as pool:
                return np.array(list(pool.map(lambda y: average(np.frombuffer(get(url, start + y * line + first * unit, n * unit), kind).astype(np.float64)), wanted)))
        # Heights every metre: 5 rows of each 20.
        h = read(GALE_HEIGHTS, (459892, False), 32980 * 4, "<f4", 6000, cols * STEP, [23200 + j * STEP + k for j in range(rows) for k in (2, 6, 10, 14, 18)],
                 lambda r: r.reshape(cols, STEP).mean(1)).reshape(rows, 5, cols).mean(1)
        # The picture every 25 cm: 3 rows of each 24, which is 6 m.
        left, top = round((x0 - 8126248) * 4), round((-241164 - y0) * 4)
        pic = read(GALE_PICTURE, (2240372, True), 180000, "u1", left, wide * 24, [top + j * 24 + k for j in range(high) for k in (4, 12, 20)],
                   lambda r: r.reshape(wide, 24).mean(1)).reshape(high, 3, wide).mean(1)
        np.savez(kept, h=h, pic=pic.astype(np.float32))
    kept = np.load(kept)
    if kept["h"].min() < -9000 or kept["h"].max() > 9000:
        raise ValueError("a hole in the heights")
    h = kept["h"].copy()
    # On the slope south-east of the route a fine map meets a coarser one, which is some 10 m lower: a straight cliff
    # that isn't there. It's eased over 200 m.
    for r in range(690, rows):
        c = round(688 + 0.0775 * (r - 775))
        h[r, c - 5:c + 6] = np.linspace(h[r, c - 5], h[r, c + 5], 11)
    return h, kept["pic"], x0, y0


def build(name, h, pic, x0, y0):
    out = os.path.join(PUBLIC, name)
    os.makedirs(out, exist_ok=True)

    def save(file, data):
        with open(os.path.join(out, file), "wb") as f:
            f.write(data)
        print(f"{name}/{file}  {len(data) / 1000:.0f} KB")

    rows, cols = h.shape
    # The maps measure east along the equator, so the ground there is this much wider than it is.
    squeeze = float(np.cos((y0 - rows * STEP / 2) / RADIUS))
    low = float(np.floor(h.min()))
    save("ground-20.bin", pack(h, low))
    half = h.reshape(rows // 2, 2, cols // 2, 2).mean((1, 3))
    save("ground-40.bin", pack(half, low))

    # The picture's own light: its brightness follows how much the ground leans east and south (about a quarter of
    # all its contrast does, at Jezero), so that part is worked out from the heights and divided out.
    high, wide = pic.shape
    south, east = np.gradient(h, STEP, STEP * squeeze, axis=(0, 1))
    up = 1 / np.sqrt(1 + east**2 + south**2)
    lean = np.stack([-east * up, -south * up, np.ones_like(up)], -1)
    small = np.asarray(Image.fromarray(pic).resize((cols, rows), Image.BOX))
    fit, *_ = np.linalg.lstsq(lean.reshape(-1, 3), small.ravel(), rcond=None)
    light = (lean @ fit) / small.mean()
    print("light in the picture, east, south, level:", np.round(fit, 1))
    light = np.asarray(Image.fromarray(light.astype(np.float32)).resize((wide, high), Image.BICUBIC))
    flat = np.clip(pic / np.clip(light, 0.45, 1.8), 1, 255).astype(np.uint8)
    for file, w in (("picture-6.webp", wide), ("picture-11.webp", 2048)):
        im = Image.fromarray(flat)
        if w != wide:
            im = im.resize((w, round(high * w / wide)), Image.LANCZOS)
        path = os.path.join(out, file)
        im.convert("RGB").save(path, quality=82, method=6)
        print(f"{name}/{file}  {im.size}  {os.path.getsize(path) / 1000:.0f} KB")
    save("ground.json", json.dumps({"cols": cols, "rows": rows, "low": low, "step": [round(STEP * squeeze, 4), STEP], "east": x0, "north": y0, "radius": RADIUS}).encode())


os.makedirs(CACHE, exist_ok=True)
for site in sys.argv[1:] or ["jezero", "gale"]:
    build(site, *{"jezero": jezero, "gale": gale}[site]())
