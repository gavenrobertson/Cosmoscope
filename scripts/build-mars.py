"""Builds the Mars surface's ground and Perseverance's route (docs/plans/mars-surface.md) into public/mars.

  python3 scripts/build-mars.py          all of it; the two USGS files (46 MB) are kept in .cache/mars
  python3 scripts/build-mars.py route    only the route, from NASA's rover-map files: before each publish

Needs numpy, pillow and tifffile.

ground-20.bin, ground-40.bin  heights every 20 m, and every 40 m for phones: gzip of 16-bit steps of 0.1 m, each
                              row as differences from the point before, low bytes then high bytes
picture-6.webp, -11.webp      the ground picture at 6 m, and at 11 m for phones, with the shading of the afternoon it
                              was taken in divided out, so the page can light the ground from where the Sun is now
ground.json                   sizes, and where the corner is
route.json                    every stop and the line between them, in metres from the corner
"""
import gzip
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CACHE, OUT = os.path.join(ROOT, ".cache/mars"), os.path.join(ROOT, "public/mars")
USGS = "https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/mars2020_trn/CTX/"
FILES = {
    "heights.tif": USGS + "JEZ_ctx_B_soc_008_DTM_MOLAtopography_DeltaGeoid_20m_Eqc_latTs0_lon0.tif",  # doi.org/10.5066/P906QQT8
    "picture.tif": USGS + "JEZ_ctx_B_soc_008_orthoMosaic_6m_Eqc_latTs0_lon0.tif",  # doi.org/10.5066/P9GV1ND3, CC0
}
ROVER = "https://mars.nasa.gov/mmgis-maps/M20/Layers/json/"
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


def thin(p, tol):
    """The points of a line that keep it within tol of where it was (Douglas and Peucker)."""
    keep, todo = {0, len(p) - 1}, [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        d, v = p[b] - p[a], p[a + 1:b] - p[a]
        n = d @ d
        off = v - np.outer(np.clip(v @ d / n, 0, 1), d) if n else v
        far = np.hypot(off[:, 0], off[:, 1])
        i = int(far.argmax())
        if far[i] > tol:
            keep.add(a + 1 + i)
            todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return p[sorted(keep)]


def route():
    stops, drives = (json.loads(get(ROVER + f))["features"] for f in ("M20_waypoints.json", "M20_traverse.json"))

    def place(lonlat):
        a = np.radians(np.asarray(lonlat, float)[..., :2]) * RADIUS
        return np.stack([(a[..., 0] - X0) * SQUEEZE, Y0 - a[..., 1]], -1)

    # Where the rover was at the end of each sol it drove. NASA's running distance is 0 at a stop in the middle of a drive.
    days, driven = {}, 0.0
    for s in stops:
        p = s["properties"]
        driven = max(driven, p["dist_total_m"])
        x, z = place(s["geometry"]["coordinates"])
        days[p["sol"]] = [p["sol"], p["site"], p["drive"], round(float(x), 1), round(float(z), 1), round(s["geometry"]["coordinates"][2], 1), round(driven)]
    # The line in pieces: a few drives start again from somewhere the rover had been, and nothing joins those.
    pieces = []
    for d in drives:
        line, sol = place(d["geometry"]["coordinates"]), d["properties"]["sol"]
        if pieces and np.hypot(*(line[0] - pieces[-1][-1][1][-1])) < 10:
            pieces[-1].append((sol, line))
        else:
            pieces.append([(sol, line)])
    out = []
    for piece in pieces:
        pts, sols = [], []
        for sol, line in piece:
            line = thin(line, 0.5)
            for q in line if not pts else line[1:]:
                pts.append([round(float(q[0]), 1), round(float(q[1]), 1)])
                sols.append(sol)
        out.append({"at": [c for q in pts for c in q], "sol": sols})
    size = (COLS * STEP * SQUEEZE, ROWS * STEP)
    for d in days.values():
        assert 0 < d[3] < size[0] and 0 < d[4] < size[1], f"sol {d[0]} is off the map: widen it"
    last = list(days.values())[-1]
    print(f"{len(days)} stops to sol {last[0]}, {last[6] / 1609.344:.2f} miles, {sum(len(p['sol']) for p in out)} points in {len(out)} pieces")
    save("route.json", json.dumps({"fetched": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "stops": list(days.values()), "line": out}, separators=(",", ":")).encode())


os.makedirs(OUT, exist_ok=True)
if sys.argv[1:] != ["route"]:
    ground()
route()
