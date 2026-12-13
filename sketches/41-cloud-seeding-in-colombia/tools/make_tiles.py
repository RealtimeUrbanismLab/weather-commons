"""Cut a georeferenced map (GeoTIFF in EPSG:3857) into web map tiles for the 3D view.

Usage:
    python3 tools/make_tiles.py path/to/Magdalena1956_croppedV002.tif [max_zoom]

Writes data/tiles-magdalena-1956/{z}/{x}/{y}.png (the usual "slippy map" layout,
the same as OpenStreetMap) and data/tiles-magdalena-1956/tiles.json (corners, zooms).
The map keeps its own colours (black ink on white paper), as PNGs with 16 grey levels.
Each zoom level is made by shrinking the whole map with a smooth filter first,
so thin lines stay visible as grey instead of breaking up. Needs Pillow only.
"""

import json
import math
import sys
from pathlib import Path

from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "data" / "tiles-magdalena-1956"
R = 6378137.0
HALF = math.pi * R          # half the width of the Web Mercator world, metres
TILE = 256
MIN_ZOOM = 8


def lon(x):
    return math.degrees(x / R)


def lat(y):
    return math.degrees(2 * math.atan(math.exp(y / R)) - math.pi / 2)


def main(src, max_zoom):
    im = Image.open(src)
    tags = im.tag_v2
    geokeys = tags.get(34735)
    if geokeys is None or 3857 not in geokeys:
        sys.exit("Expected a GeoTIFF in EPSG:3857 (WGS 84 / Pseudo-Mercator).")
    sx, sy, _ = tags[33550]
    _, _, _, x0, y0, _ = tags[33922]
    w, h = im.size
    x1, y1 = x0 + w * sx, y0 - h * sy
    grey = im.convert("L")
    full = Image.new("L", (w, h), 255)   # mask: 255 where the map has pixels

    total = 0
    for z in range(MIN_ZOOM, max_zoom + 1):
        res = 2 * HALF / (TILE * 2 ** z)            # metres per tile pixel at this zoom
        k = sx / res                                 # source pixels -> tile pixels
        sw, sh = max(1, round(w * k)), max(1, round(h * k))
        filt = Image.LANCZOS if k < 1 else Image.BICUBIC
        # 16 grey levels: invisible on a black-and-white scan, and the tiles are about half the size.
        g = grey.resize((sw, sh), filt).point(lambda v: round(v / 17) * 17)
        m = full.resize((sw, sh), Image.NEAREST)
        n = 2 ** z
        tx0 = int((x0 + HALF) / (2 * HALF) * n)
        tx1 = int((x1 + HALF) / (2 * HALF) * n - 1e-9)
        ty0 = int((HALF - y0) / (2 * HALF) * n)
        ty1 = int((HALF - y1) / (2 * HALF) * n - 1e-9)
        count = 0
        for tx in range(tx0, tx1 + 1):
            for ty in range(ty0, ty1 + 1):
                # The tile's top-left corner, in pixels of the shrunk map.
                left = ((-HALF + tx * TILE * res) - x0) / res
                top = (y0 - (HALF - ty * TILE * res)) / res
                box = (round(left), round(top), round(left) + TILE, round(top) + TILE)
                tile = g.crop(box)
                mask = m.crop(box)             # crop fills outside the map with 0 = transparent
                if mask.getextrema() == (0, 0):
                    continue
                p = OUT / str(z) / str(tx) / f"{ty}.png"
                p.parent.mkdir(parents=True, exist_ok=True)
                if mask.getextrema()[0] < 255:          # edge tile: keep see-through margins
                    Image.merge("LA", (tile, mask)).save(p, optimize=True)
                else:
                    tile.quantize(16).save(p, optimize=True, bits=4)
                total += p.stat().st_size
                count += 1
        print(f"zoom {z}: {count} tiles, {res:.1f} m per pixel")
    meta = {
        "about": "Mapa preliminar del departamento del Magdalena, IGAC 1956, cropped and georeferenced "
                 "by Camilo. Web map tiles (EPSG:3857, z/x/y), made by tools/make_tiles.py.",
        "west": round(lon(x0), 6), "east": round(lon(x1), 6),
        "south": round(lat(y1), 6), "north": round(lat(y0), 6),
        "min_zoom": MIN_ZOOM, "max_zoom": max_zoom,
        "source_px": [w, h], "source_pixel_m": round(sx, 3),
    }
    (OUT / "tiles.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(meta, f"{total / 1e6:.1f} MB")


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) == 3 else 13)
