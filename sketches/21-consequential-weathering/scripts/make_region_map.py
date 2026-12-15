"""Make the base map for A · I: linework of the region around Kraftwerk Schwarze Pumpe from OpenStreetMap,
and where the 17 Sentinel-2 squares sit on it. For sketch 21.

Run from the sketch folder:
    .venv/Scripts/python scripts/make_region_map.py

Input (in assets/osm/, not in git): Overpass API answers, downloaded 2026-12-14 for a box of about
150 x 150 km around the plant (bbox 50.8626,13.2701,52.2116,15.4365):
- towns.json    place=city|town nodes named Cottbus, Spremberg, Hoyerswerda
- mines.json    landuse=quarry named 'Tagebau ...' (Welzow-Süd, Nochten, Reichwalde are kept)
- jaensch2.json the way 'Tagebau Jänschwalde' (tagged disused:landuse=quarry, closed 12/2023)
- spree.json    waterway=river named Spree
- lakes.json    natural=water (lakes, reservoirs, flooded pits), kept above MIN_LAKE_KM2
- villages.json the villages Welzow, Nochten, Reichwalde, Jänschwalde (for their Sorbian names, 2026-12-15)
- borders.json  boundary=administrative, admin_level 2 (countries) and 4 (Länder, voivodeships, kraje)
Data © OpenStreetMap contributors, ODbL 1.0. Cartographic.

Welzow-Süd is also filled with a satellite picture cut to its outline (images/region-map/fill-welzow-sued.png,
from Anna-Lena's Sentinel-2 true-colour picture of 29 September 2026 in assets/gis/, see make_fill).

Output: images/region-map/map.json. Coordinates are km from the top-left corner of a 150 x 150 km square
in ETRS89 / UTM zone 33N (EPSG:25833), centred on the plant; x runs east, y runs south. Lines are
simplified to about SIMPLIFY m, so the file stays small; fine for the map, not for measuring.
The time-lapse frames are taken from Anna-Lena Mueller's GIF (assets/schwarze-pumpe-s2/
schwarze-pumpe-clouds-original.gif, 1000 x 1000 px, made from the 17 squares; checked to line up with them to the
pixel) and saved as JPG (quality 85) in images/region-map/timelapse/ beforehand.
The Sentinel-2 squares are 10 x 10 km, north up, centred on the plant in UTM zone 33 (the tiles' own
grid, WGS 84; the shift to ETRS89 is under a metre), so on this map they sit at 70-80 km both ways.
"""

import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image, ImageDraw
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

from rasterio.warp import transform
from shapely import LineString, MultiLineString, Polygon, box, line_merge, polygonize, unary_union
from shapely.geometry import mapping

HERE = Path(__file__).resolve().parent.parent
OSM = HERE / "assets" / "osm"
OUT = HERE / "images" / "region-map"
PLANT = (51.53713, 14.35329)       # lat, lon, as in images/schwarze-pumpe-s2/frames.json
SIZE = 150.0                       # km
MIN_LAKE_KM2 = 0.4
SIMPLIFY = 0.04                    # km
FILL = {"Welzow-Süd"}               # mines filled with a satellite picture, cut to their outline
FILL_SOURCE = "2026-09-29-00_00_2026-09-29-23_59_Sentinel-2_L2A_True_color.tiff"   # assets/gis/Copernicus_Browser_images/
FILL_RES = 20                      # m per pixel of the cut-out (the source has about 60 m)
MINES = {                          # OSM name starts with -> label on the map
    "Tagebau Welzow-Süd": "Welzow-Süd",
    "Tagebau Nochten": "Nochten",
    "Tagebau Reichwalde": "Reichwalde",
    "Tagebau Jänschwalde": "Jänschwalde",
}

(PE,), (PN,) = transform("EPSG:4326", "EPSG:25833", [PLANT[1]], [PLANT[0]])
X0, YTOP = PE - SIZE * 500, PN + SIZE * 500
FRAME = box(0, 0, SIZE, SIZE)


def load(name):
    return json.load(open(OSM / f"{name}.json", encoding="utf-8"))["elements"]


def to_km(pts):
    """[(lon, lat), ...] -> [(x km, y km), ...] on the map."""
    if not pts:
        return []
    es, ns = transform("EPSG:4326", "EPSG:25833", [p[0] for p in pts], [p[1] for p in pts])
    return [((e - X0) / 1000, (YTOP - n) / 1000) for e, n in zip(es, ns)]


def runs(geom):
    """Overpass 'geometry' list -> runs of points; out geom(bbox) leaves gaps (null) outside the box."""
    out, cur = [], []
    for g in geom or []:
        if g is None:
            if len(cur) > 1:
                out.append(cur)
            cur = []
        else:
            cur.append((g["lon"], g["lat"]))
    if len(cur) > 1:
        out.append(cur)
    return [to_km(r) for r in out]


def polygon_of(e):
    """A closed way or a multipolygon relation -> shapely polygon(s) in map km."""
    if e["type"] == "way":
        pts = to_km([(g["lon"], g["lat"]) for g in e["geometry"]])
        return Polygon(pts).buffer(0) if len(pts) > 3 else None
    outer, inner = [], []
    for m in e["members"]:
        if m["type"] != "way":
            continue
        for r in runs(m.get("geometry")):
            (inner if m["role"] == "inner" else outer).append(LineString(r))
    if not outer:
        return None
    shape = unary_union(list(polygonize(outer).geoms)).buffer(0)
    if inner:
        shape = shape.difference(unary_union(list(polygonize(inner).geoms)))
    return shape


def rnd(geom):
    """GeoJSON-like coordinates, rounded to 10 m."""
    def r(c):
        if isinstance(c[0], (int, float)):
            return [round(c[0], 2), round(c[1], 2)]
        return [r(x) for x in c]
    return r(mapping(geom)["coordinates"])


def lines(geom):
    """Any line geometry -> list of point lists."""
    if geom.is_empty:
        return []
    if geom.geom_type == "LineString":
        return [rnd(geom)]
    return [rnd(g) for g in getattr(geom, "geoms", []) if g.geom_type == "LineString"]


def polys(geom):
    if geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [rnd(geom)]
    return [rnd(g) for g in getattr(geom, "geoms", []) if g.geom_type == "Polygon"]


NOCHTEN_SOURCE = "2026-10-16-00_00_2026-10-16-23_59_Sentinel-2_L2A_False_color.tiff"   # assets/gis/Copernicus_Browser_images/


def make_fill_false(label, polys_km):
    """Cut Anna-Lena's Sentinel-2 false-colour picture of 16 October 2026 (Copernicus Browser, about 13 m pixels,
    EPSG:4326, uint16) to a mine's outline, reprojected to the map's grid at 10 m. Each band is stretched between
    its 2nd and 98th percentile inside the mine. Without the asset, the PNG made before is kept."""
    name = "fill-" + label.lower().replace("ü", "ue").replace(" ", "-") + ".webp"   # WebP with see-through edges: a tenth of the PNG's size
    xs = [p[0] for poly in polys_km for r in poly for p in r]
    ys = [p[1] for poly in polys_km for r in poly for p in r]
    x0, x1, y0, y1 = min(xs) - 0.1, max(xs) + 0.1, min(ys) - 0.1, max(ys) + 0.1
    info = {"file": name, "x": round(x0, 3), "y": round(y0, 3), "w": round(x1 - x0, 3), "h": round(y1 - y0, 3),
            "source": "Copernicus Sentinel-2 L2A false colour, 16 October 2026 (Copernicus Browser), observed; "
                      "contains modified Copernicus Sentinel data 2026"}
    src_path = HERE / "assets" / "gis" / "Copernicus_Browser_images" / NOCHTEN_SOURCE
    if not src_path.exists():
        return info if (OUT / name).exists() else None
    res = 10
    w, h = round((x1 - x0) * 1000 / res), round((y1 - y0) * 1000 / res)
    dst_tf = from_origin(X0 + x0 * 1000, YTOP - y0 * 1000, res, res)
    out = np.zeros((3, h, w), np.float32)
    with rasterio.open(src_path) as src:
        for i in range(3):
            reproject(rasterio.band(src, i + 1), out[i], dst_transform=dst_tf, dst_crs="EPSG:25833", resampling=Resampling.bilinear)
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    px = lambda pt: ((pt[0] - x0) * 1000 / res, (pt[1] - y0) * 1000 / res)
    for poly in polys_km:
        d.polygon([px(p) for p in poly[0]], fill=255)
        for hole in poly[1:]:
            d.polygon([px(p) for p in hole], fill=0)
    m = np.asarray(mask) > 0
    for i in range(3):
        lo, hi = np.percentile(out[i][m], 2), np.percentile(out[i][m], 98)
        out[i] = np.clip((out[i] - lo) / max(hi - lo, 1), 0, 1) * 255
    rgb = Image.fromarray(np.moveaxis(out, 0, -1).round().astype(np.uint8))
    rgb.putalpha(mask)
    rgb.save(OUT / name, "WEBP", quality=85, method=6)
    return info


def make_fill(label, polys_km):
    """Cut Anna-Lena's Sentinel-2 true-colour picture of 29 September 2026 (Copernicus Browser; the one on
    A · III, coloured with the stretch saved in her QGIS project) to a mine's outline: a PNG that is
    see-through outside the mine, in the map's grid (EPSG:25833)."""
    sys.path.insert(0, str(HERE / "scripts"))
    from make_radar_map import GIS, qgis_stretch
    xs = [p[0] for poly in polys_km for r in poly for p in r]
    ys = [p[1] for poly in polys_km for r in poly for p in r]
    x0, x1, y0, y1 = min(xs) - 0.1, max(xs) + 0.1, min(ys) - 0.1, max(ys) + 0.1
    w, h = round((x1 - x0) * 1000 / FILL_RES), round((y1 - y0) * 1000 / FILL_RES)
    dst_tf = from_origin(X0 + x0 * 1000, YTOP - y0 * 1000, FILL_RES, FILL_RES)
    out = np.zeros((3, h, w), np.float32)
    with rasterio.open(GIS / "Copernicus_Browser_images" / FILL_SOURCE) as src:
        for i in range(3):
            reproject(rasterio.band(src, i + 1), out[i], dst_transform=dst_tf, dst_crs="EPSG:25833", resampling=Resampling.bilinear)
    for i, (lo, hi) in enumerate(qgis_stretch(FILL_SOURCE)):
        out[i] = np.clip((out[i] - lo) / (hi - lo), 0, 1) * 255
    rgb = Image.fromarray(np.moveaxis(out, 0, -1).round().astype(np.uint8))
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    px = lambda pt: ((pt[0] - x0) * 1000 / FILL_RES, (pt[1] - y0) * 1000 / FILL_RES)
    for poly in polys_km:
        d.polygon([px(p) for p in poly[0]], fill=255)
        for hole in poly[1:]:
            d.polygon([px(p) for p in hole], fill=0)
    rgb.putalpha(mask)
    name = "fill-" + label.lower().replace("ü", "ue").replace(" ", "-") + ".png"
    rgb.save(OUT / name, optimize=True)
    return {"file": name, "x": round(x0, 3), "y": round(y0, 3), "w": round(x1 - x0, 3), "h": round(y1 - y0, 3),
            "source": "Copernicus Sentinel-2 L2A true colour, 29 September 2026 (Copernicus Browser), observed; "
                      "contains modified Copernicus Sentinel data 2026"}


GIF = HERE / "assets" / "schwarze-pumpe-s2" / "schwarze-pumpe-clouds-original.gif"
CLOUD = {"frame": "2016-09-16", "crop": (270, 290, 560, 560)}   # the cumulus in frame 15, pixels of the 1000 px square


def red_boxes():
    """Where Anna-Lena's red box is in each frame of her GIF (it follows the clouds): the bounding box of each
    connected run of red pixels, in map km. Read from the GIF itself (exact colours), not the JPG copies."""
    from collections import deque
    from PIL import ImageSequence
    if not GIF.exists():
        return None
    out = []
    for f in ImageSequence.Iterator(Image.open(GIF)):
        a = np.asarray(f.convert("RGB")).astype(int)
        m = (a[..., 0] - np.maximum(a[..., 1], a[..., 2]) > 90) & (a[..., 0] > 150)
        seen = np.zeros_like(m)
        boxes = []
        for y, x in zip(*np.nonzero(m)):
            if seen[y, x]:
                continue
            q, pts = deque([(y, x)]), []
            seen[y, x] = True
            while q:
                cy, cx = q.popleft()
                pts.append((cy, cx))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < m.shape[0] and 0 <= nx < m.shape[1] and m[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            q.append((ny, nx))
            if len(pts) > 40:
                ys, xs = [q_[0] for q_ in pts], [q_[1] for q_ in pts]
                k = 10 / m.shape[1]                      # km per pixel (the square is 10 km)
                boxes.append([round(70 + min(xs) * k, 3), round(70 + min(ys) * k, 3), round(70 + (max(xs) + 1) * k, 3), round(70 + (max(ys) + 1) * k, 3)])
        out.append(boxes)
    return out


def make_cloud():
    """A cloud to float across the map: the cumulus of 16 September 2016 (Sentinel-2, frame 15), cut out of the
    plain frame by its brightness, with soft edges; only the cloud connected to the middle of the crop is kept,
    so white roofs nearby stay out. Saved as a see-through PNG; 10 m pixels, so its size on the map is true."""
    from collections import deque
    from PIL import ImageFilter
    img = Image.open(HERE / "images" / "schwarze-pumpe-s2" / f"{CLOUD['frame']}.jpg").convert("RGB").crop(CLOUD["crop"])
    a = np.asarray(img).astype(float)
    lum = a.mean(-1)
    core = lum > 205
    h, w = core.shape
    core[222:, 195:] = False                         # the power station's white roofs, which touch the cloud's lower edge
    keep = np.zeros_like(core)
    start = max(((y, x) for y in range(h // 3, 2 * h // 3) for x in range(w // 3, 2 * w // 3) if core[y, x]), key=lambda p: lum[p])
    q = deque([start]); keep[start] = True
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
            if 0 <= ny < h and 0 <= nx < w and core[ny, nx] and not keep[ny, nx]:
                keep[ny, nx] = True
                q.append((ny, nx))
    mask = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(4))
    soft = np.clip((lum - 120) / 90, 0, 1) * (np.asarray(mask) / 255)       # the thin edges fade with the brightness
    rgba = np.dstack([a, soft * 255]).round().astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(OUT / "cloud-2016-09-16.png", optimize=True)
    return {"file": "cloud-2016-09-16.png", "w": round(w / 100, 2), "h": round(h / 100, 2),
            "source": "Copernicus Sentinel-2 L2A true colour, 16 September 2016, 10 m (frame 15 of the time-lapse); "
                      "cut out by brightness. Observed cloud; its drifting on the map is interpretive."}



RAIN = {"frame": "2016-07-28", "crop": (600, 440, 1000, 960)}   # the cloud mass at the lower right of that frame


def make_rain_cloud():
    """A grey rain cloud: the large cloud mass at the lower right of Anna-Lena's Sentinel-2 square of 28 July 2016
    (10 m; one of the 21 days downloaded, not in the time-lapse; assets/schwarze-pumpe-s2/), cut out by brightness
    like the white cloud, then toned grey and a little darker so that it reads as a rain cloud. Observed cloud; the
    grey tone and its drifting are interpretive. Without the asset, the PNG made before is kept."""
    from collections import deque
    from PIL import ImageFilter
    name = "rain-cloud-2016-07-28.png"
    src = HERE / "assets" / "schwarze-pumpe-s2" / f"{RAIN['frame']}.jpg"
    info = {"file": name, "source": "Copernicus Sentinel-2 L2A true colour, 28 July 2016, 10 m (Anna-Lena's download, "
            "not in the time-lapse); cut out by brightness and toned grey. Observed cloud; the grey tone and its drifting "
            "are interpretive."}
    if not src.exists():
        if (OUT / name).exists():
            w, h = Image.open(OUT / name).size
            return {**info, "w": round(w / 100, 2), "h": round(h / 100, 2)}
        return None
    img = Image.open(src).convert("RGB").crop(RAIN["crop"])
    a = np.asarray(img).astype(float)
    lum = a.mean(-1)
    core = lum > 175
    h, w = core.shape
    keep = np.zeros_like(core)
    seeds = [(y, x) for y in range(h // 4, 3 * h // 4) for x in range(w // 4, 3 * w // 4) if core[y, x]]
    start = max(seeds, key=lambda p: lum[p])
    q = deque([start]); keep[start] = True
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
            if 0 <= ny < h and 0 <= nx < w and core[ny, nx] and not keep[ny, nx]:
                keep[ny, nx] = True
                q.append((ny, nx))
    ys, xs = np.nonzero(keep)
    y0, y1, x0, x1 = max(0, ys.min() - 12), min(h, ys.max() + 13), max(0, xs.min() - 12), min(w, xs.max() + 13)
    mask = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))
    soft = np.clip((lum - 110) / 90, 0, 1) * (np.asarray(mask) / 255)
    grey = (lum - 160) * 0.85 + 58                           # toned dark grey, with more contrast; the cloud's own light and shade stay
    rgb = np.dstack([grey * 0.97, grey * 1.0, grey * 1.05])
    rgba = np.dstack([np.clip(rgb, 0, 255), soft * 255]).round().astype(np.uint8)[y0:y1, x0:x1]
    Image.fromarray(rgba, "RGBA").save(OUT / name, optimize=True)
    return {**info, "w": round((x1 - x0) / 100, 2), "h": round((y1 - y0) / 100, 2)}



BIG = {"frame": "2015-09-02", "crop": (0, 150, 880, 570)}   # the band of cloud across the top half of that frame


def make_big_cloud():
    """The large cloud for the end of A · I: the band of cumulus across Anna-Lena's Sentinel-2 square of
    2 September 2015 (10 m; one of the 21 days downloaded, not in the time-lapse; assets/schwarze-pumpe-s2/), cut
    out by brightness with soft edges. Observed cloud; how it is shown (hovering, glowing pink) is interpretive.
    Without the asset, the PNG made before is kept."""
    from collections import deque
    from PIL import ImageFilter
    name = "big-cloud-2015-09-02.png"
    src = HERE / "assets" / "schwarze-pumpe-s2" / f"{BIG['frame']}.jpg"
    info = {"file": name, "source": "Copernicus Sentinel-2 L2A true colour, 2 September 2015, 10 m (Anna-Lena's download, "
            "not in the time-lapse); cut out by brightness. Observed cloud; its hovering and pink glow are interpretive."}
    if not src.exists():
        if (OUT / name).exists():
            w, h = Image.open(OUT / name).size
            return {**info, "w": round(w / 50, 2), "h": round(h / 50, 2)}
        return None
    a = np.asarray(Image.open(src).convert("RGB").crop(BIG["crop"])).astype(float)
    lum = a.mean(-1)
    core = lum > 200
    h, w = core.shape
    core[332:, 440:580] = False                      # the power station's white roofs below the band
    keep = np.zeros_like(core)
    seeds = [(y, x) for y in range(h // 3, 2 * h // 3) for x in range(w // 3, 2 * w // 3) if core[y, x]]
    start = max(seeds, key=lambda p: lum[p])
    q = deque([start]); keep[start] = True
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
            if 0 <= ny < h and 0 <= nx < w and core[ny, nx] and not keep[ny, nx]:
                keep[ny, nx] = True
                q.append((ny, nx))
    ys, xs = np.nonzero(keep)
    y0, y1, x0, x1 = max(0, ys.min() - 14), min(h, ys.max() + 15), max(0, xs.min() - 14), min(w, xs.max() + 15)
    mask = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))
    soft = np.clip((lum - 115) / 90, 0, 1) * (np.asarray(mask) / 255)
    rgba = np.dstack([a, soft * 255]).round().astype(np.uint8)[y0:y1, x0:x1]
    big = Image.fromarray(rgba, "RGBA")
    big.resize((big.width // 2, big.height // 2), Image.LANCZOS).save(OUT / name, optimize=True)   # shown on the screen, not at map scale
    return {**info, "w": round((x1 - x0) / 100, 2), "h": round((y1 - y0) / 100, 2)}


def main():
    out = {
        "about": "Base map for A · I: OpenStreetMap linework around Kraftwerk Schwarze Pumpe, 150 x 150 km, "
                 "and the Sentinel-2 squares. Cartographic; the satellite frames are observed.",
        "crs": "EPSG:25833 (ETRS89 / UTM 33N); km from the top-left corner, x east, y south",
        "origin_utm": [round(X0), round(YTOP)],
        "width_km": SIZE, "height_km": SIZE,
        "plant": {"name": "Kraftwerk Schwarze Pumpe", "x": SIZE / 2, "y": SIZE / 2},
        "source": "© OpenStreetMap contributors, ODbL 1.0 (Overpass API, downloaded 2026-12-14)",
        "script": "scripts/make_region_map.py",
    }

    # borders: countries over Länder; a way shared by both is drawn once, as a country border
    level = {}
    for e in load("borders"):
        lv = int(e["tags"].get("admin_level", 9))
        for m in e["members"]:
            if m["type"] == "way":
                level[m["ref"]] = min(level.get(m["ref"], 9), lv)
    geo = {}
    for e in load("borders"):
        for m in e["members"]:
            if m["type"] == "way" and m["ref"] not in geo:
                geo[m["ref"]] = runs(m.get("geometry"))
    for lv, key in ((2, "borders_country"), (4, "borders_state")):
        ls = [LineString(r) for ref, rs in geo.items() if level[ref] == lv for r in rs]
        merged = line_merge(unary_union(ls).intersection(FRAME)).simplify(SIMPLIFY)
        out[key] = lines(merged)

    # the Spree, joined into as few lines as possible
    spree = [LineString(r) for e in load("spree") for r in runs(e["geometry"])]
    out["rivers"] = [{"name": "Spree", "lines": lines(line_merge(unary_union(spree)).intersection(FRAME).simplify(SIMPLIFY))}]

    # lakes and reservoirs, including the flooded pits; only the larger ones, no names
    lakes = []
    for e in load("lakes"):
        try:
            p = polygon_of(e)
        except Exception:
            continue
        if p is not None and not p.is_empty and p.area >= MIN_LAKE_KM2:
            lakes.append(p)
    lake = unary_union(lakes).intersection(FRAME).simplify(SIMPLIFY)
    out["lakes"] = polys(lake)

    # open-cast mines, with their names
    villages = {}
    for e in load("villages"):
        de, _, hsb = e["tags"]["name"].partition(" - ")
        villages[de.strip()] = e["tags"].get("name:hsb") or e["tags"].get("name:dsb") or hsb.strip()
    out["mines"] = []
    for e in load("mines") + load("jaensch2"):
        name = e["tags"].get("name", "")
        label = next((v for k, v in MINES.items() if name.startswith(k)), None)
        if not label:
            continue
        p = polygon_of(e).intersection(FRAME).simplify(SIMPLIFY)
        at = p.representative_point()
        # Sorbian: only the place name, the village the mine is named after (villages.json), plus
        # '-pódpołdnjo' (south) for Welzow-Süd, as in the mine's own Sorbian name in OSM
        place = label.removesuffix("-Süd")
        sorb = villages.get(place, "") + ("-pódpołdnjo" if label.endswith("-Süd") else "")
        OUT.mkdir(parents=True, exist_ok=True)
        fill = make_fill(label, polys(p)) if label in FILL else make_fill_false(label, polys(p)) if label == "Nochten" else None
        out["mines"].append({
            "name": label, "name_sorbian": sorb, "osm_name": name,
            "closed": "disused:landuse" in e["tags"],
            "label": [round(at.x, 2), round(at.y, 2)], "polygons": polys(p),
            **({"fill": fill} if fill else {})})

    # towns
    out["towns"] = []
    for e in load("towns"):
        (x, y), = to_km([(e["lon"], e["lat"])])
        de, _, hsb = e["tags"]["name"].partition(" - ")
        out["towns"].append({"name": de.strip(), "name_sorbian": hsb.strip(), "place": e["tags"]["place"],
                             "x": round(x, 2), "y": round(y, 2)})

    # the satellite squares: Anna-Lena Mueller's time-lapse GIF (the 17 Sentinel-2 squares with her dates
    # and a red box around the cooling towers), one JPG per frame in images/region-map/timelapse/
    s2 = json.load(open(HERE / "images" / "schwarze-pumpe-s2" / "frames.json", encoding="utf-8"))
    half = s2["size_m"] / 2000
    tl = sorted((OUT / "timelapse").glob("*.jpg"))
    out["sentinel"] = {
        "x": SIZE / 2 - half, "y": SIZE / 2 - half, "w": 2 * half, "h": 2 * half,
        "seconds_per_frame": 2,   # half the speed of the GIF
        "note": "Copernicus Sentinel-2 L2A, true colour, observed; dates and red box added by Anna-Lena Mueller, interpretive. "
                "Contains modified Copernicus Sentinel data 2015-2016.",
        "frames": [{"date": f["date"], "file": "timelapse/" + t.name} for f, t in zip(s2["frames"], tl)],
    }

    boxes = red_boxes()
    if boxes is None and (OUT / "map.json").exists():       # without the GIF: keep the boxes found before
        old = json.loads((OUT / "map.json").read_text(encoding="utf-8"))
        boxes = [f.get("boxes", []) for f in old["sentinel"]["frames"]]
    for f, b in zip(out["sentinel"]["frames"], boxes or []):
        f["boxes"] = b
    # lakes where it 'rains' (A · I): the eight largest lakes and flooded pits around the plant, each cut out of
    # the same Sentinel-2 picture of 29 September 2026 as Welzow-Süd, to appear like a puddle after the rain
    sq = box(69, 69, 81, 81)
    cands = []
    for poly in out["lakes"]:
        P = Polygon(poly[0], poly[1:]).buffer(0)
        c = P.centroid
        if 56 < c.x < 96 and 63 < c.y < 90 and P.area >= 1.0 and not P.intersects(sq):
            cands.append((P.area, poly, c))
    out["puddles"] = []
    for i, (area, poly, c) in enumerate(sorted(cands, key=lambda q: -q[0])[:8]):
        out["puddles"].append({"polygons": [poly], "centre": [round(c.x, 2), round(c.y, 2)], "area_km2": round(area, 2),
                               "fill": make_fill(f"lake-{i + 1}", [poly])})
    out["cloud"] = make_cloud()
    out["rain_cloud"] = make_rain_cloud()
    out["big_cloud"] = make_big_cloud()

    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "map.json"
    path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n = lambda k: sum(len(p) for p in out[k])
    print(f"{path}: {path.stat().st_size / 1024:.0f} kB; lakes {len(out['lakes'])}, mines {[m['name'] for m in out['mines']]}, "
          f"towns {[t['name'] for t in out['towns']]}, border lines {n('borders_country')}+{n('borders_state')}")


if __name__ == "__main__":
    main()
