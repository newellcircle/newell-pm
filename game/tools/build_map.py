"""Build data/hamilton.js from MassGIS parcels and Overture Maps extracts.

Usage: python build_map.py <parcel_dir> <overture_dir>
  parcel_dir    unzipped MassGIS L3_SHP_M119_HAMILTON.zip
  overture_dir  building/segment/place/water/land/land_use .parquet files (see fetch_overture.py)

Owner names, owner addresses and sale records in the assessor table are never read into the output.
"""
import collections
import glob
import json
import math
import os
import re
import sys

import pyarrow.parquet as pq
import pyproj
import shapefile
import shapely
import shapely.affinity
from shapely.geometry import LineString, Point, Polygon, box, shape

PARCELS, OVERTURE = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "hamilton.js")

# Playable area: Hamilton center (longitude / latitude).
WEST, SOUTH, EAST, NORTH = -70.893, 42.599, -70.855, 42.629

to_m = pyproj.Transformer.from_crs(4326, 26986, always_xy=True).transform
corners = [to_m(x, y) for x in (WEST, EAST) for y in (SOUTH, NORTH)]
X0, X1 = min(c[0] for c in corners), max(c[0] for c in corners)
Y0, Y1 = min(c[1] for c in corners), max(c[1] for c in corners)
W, H = int(X1 - X0), int(Y1 - Y0)
AREA = box(0, 0, W, H)


def local(geom):
    """State-plane metres -> game metres (origin north-west, y grows south)."""
    return shapely.transform(geom, lambda c: (c - (X0, Y1)) * (1, -1))


def from_lonlat(wkb):
    return local(shapely.transform(shapely.from_wkb(wkb), to_m, interleaved=False))


def rows(name):
    return pq.read_table(os.path.join(OVERTURE, name + ".parquet")).to_pylist()


def coords(ring):
    return [v for x, y in ring for v in (round(x, 1), round(y, 1))]


def polys(geom):
    if geom.geom_type == "Polygon":
        return [geom]
    return [g for g in getattr(geom, "geoms", []) if g.geom_type == "Polygon"]


def lines(geom):
    if geom.geom_type == "LineString":
        return [geom]
    return [g for g in getattr(geom, "geoms", []) if g.geom_type == "LineString"]


# ---------------------------------------------------------------- parcels
def find(pattern):
    return glob.glob(os.path.join(PARCELS, "**", pattern), recursive=True)[0]


assess = collections.defaultdict(list)
for rec in shapefile.Reader(find("*Assess*.dbf"), encoding="latin-1").iterRecords():
    a = rec.as_dict()
    assess[a["LOC_ID"]].append(a)

use_desc = {}
for rec in shapefile.Reader(find("*UC_LUT*.dbf"), encoding="latin-1").iterRecords():
    d = rec.as_dict()
    use_desc[d["USE_CODE"]] = d["USE_DESC"]

parcels = []
for sr in shapefile.Reader(find("*TaxPar*.shp"), encoding="latin-1").iterShapeRecords():
    geom = local(shape(sr.shape.__geo_interface__))
    if not geom.intersects(AREA):
        continue
    records = assess.get(sr.record.as_dict()["LOC_ID"])
    if not records:
        continue
    main = max(records, key=lambda r: r["BLD_AREA"] or 0)
    parcels.append({"geom": geom, "a": main, "units": max(len(records), int(main["UNITS"] or 0))})
ptree = shapely.STRtree([p["geom"] for p in parcels])

# ---------------------------------------------------------------- buildings
buildings = []
for r in rows("building"):
    geom = from_lonlat(r["geometry"])
    for poly in polys(geom):
        if poly.area < 14 or not AREA.contains(poly):
            continue
        hits = ptree.query(poly.representative_point(), predicate="intersects")
        buildings.append({
            "poly": poly,
            "parcel": int(hits[0]) if len(hits) else None,
            "name": (r.get("names") or {}).get("primary") if r.get("names") else None,
            "cls": r.get("class"),
            "shops": [],
        })
btree = shapely.STRtree([b["poly"] for b in buildings])

# ---------------------------------------------------------------- places
KINDS = [  # first match wins
    ("convenience", r"cumberland|convenien|citgo|sunoco|gas station|fueling"),
    ("grocery", r"crosby|family markets|grocery|supermarket"),
    ("pharmacy", r"\bcvs\b|pharmacy"),
    ("liquor", r"package store|liquor|wine"),
    ("fire", r"fire department|fire station"),
    ("police", r"police"),
    ("library", r"library|\bbooks\b|bookstore"),
    ("school", r"school(?! of dance)|elementary|learning tree"),
    ("church", r"\bchurch\b|chapel|parish"),
    ("vet", r"veterinar|animal hospital|natural dog|\bpet\b"),
    ("auto", r"auto |auto$|car ?parts|carparts|car care|motors|power equipment|\btire"),
    ("community", r"community house|ymca|senior center|council on aging|food pantry|food bank|town hall|board of health"),
    ("medical", r"medical|\bmd\b|dmd|dental|dentist|clinic|health|orthodont|eye |physician|chiroprac"),
    ("pizza", r"pizz|tavern|restaurant|cafe|café|bakery|baking|dunkin|yogurt|jumbo house|grill|catering"),
    ("hardware", r"hardware|lumber|fuel\b|tree service|landscap"),
    ("post", r"postal|post office"),
    ("bank", r"\bbank\b|salem five|credit union"),
    ("farm", r"farm|stable|equine|hunt club|garden"),
    ("retail", r"talbots|consign|toy store|cleaners|interiors|gifts|clothing|salon|spa\b|shop|boutique|studio"),
]
GENERIC = {"medical": "Medical office", "office": "Office"}


def kind_of(name, category):
    text = (name + " " + (category or "").replace("_", " ")).lower()
    for kind, pattern in KINDS:
        if re.search(pattern, text):
            return kind
    return "office"


def public_name(name, kind):
    """Do not label the map with what looks like a private individual."""
    if re.search(r"\b(MD|DMD|NP|DDS)\b|\bDr\.? |, ?M\.?D\b", name, re.I):
        return "Medical office"
    if kind == "office" and name != "Newell Circle" and (re.fullmatch(r"[A-Z][a-z]+ [A-Z][a-z]+", name.strip()) or re.search(r"\bLMT\b", name)):
        return "Office"
    return name.strip()


# A business label only goes on a building whose parcel is not purely residential.
def commercial_parcel(b):
    if b["parcel"] is None:
        return True
    return not str(parcels[b["parcel"]]["a"]["USE_CODE"]).lstrip("0").startswith("1")


SKIP = re.compile(r"atm|access point|real estate|realty|mortgage|financial|insurance|consult|inc\b|llc", re.I)
seen = set()
for r in sorted(rows("place"), key=lambda r: -(r.get("confidence") or 0)):
    if (r.get("confidence") or 0) < 0.55 or r.get("operating_status") == "closed":
        continue
    name = r["names"]["primary"]
    if name == "South Hamilton High School":  # stray listing: no such school is there
        continue
    pt = from_lonlat(r["geometry"])
    if not AREA.contains(pt):
        continue
    kind = kind_of(name, (r.get("taxonomy") or {}).get("primary"))
    if kind == "office" and SKIP.search(name):
        continue
    near = btree.query(pt, predicate="dwithin", distance=30)
    near = [int(i) for i in near if commercial_parcel(buildings[int(i)])]
    if not near:
        continue
    best = min(near, key=lambda i: (round(buildings[i]["poly"].distance(pt)), -buildings[i]["poly"].area))
    label = public_name(name, kind)
    key = (best, kind)
    if key in seen:
        continue
    seen.add(key)
    buildings[best]["shops"].append({"k": kind, "n": label, "p": pt.x + pt.y * 0.001})

# ---------------------------------------------------------------- classify
largest = {}
for i, b in enumerate(buildings):
    p = b["parcel"]
    if p is not None and (p not in largest or b["poly"].area > buildings[largest[p]]["poly"].area):
        largest[p] = i

PRIORITY = ["grocery", "pharmacy", "fire", "police", "convenience", "library", "school", "church", "liquor", "vet",
            "pizza", "medical", "auto", "hardware", "community", "post", "farm", "bank", "retail", "office"]


def rectify(poly):
    """Rotate a footprint about its centroid so its walls line up with the tile grid."""
    rect = poly.minimum_rotated_rectangle
    (ax, ay), (bx, by) = list(rect.exterior.coords)[:2]
    angle = math.degrees(math.atan2(by - ay, bx - ax))
    angle = (angle + 45) % 90 - 45
    return shapely.affinity.rotate(poly, -angle, origin=poly.centroid)


out_b = []
for i, b in enumerate(buildings):
    p = parcels[b["parcel"]] if b["parcel"] is not None else None
    a = p["a"] if p else {}
    code = str(a.get("USE_CODE") or "")
    desc = use_desc.get(code, "")
    area = b["poly"].area
    main = p is not None and largest.get(b["parcel"]) == i
    shops = sorted(b["shops"], key=lambda s: PRIORITY.index(s["k"]))[:6]
    if shops and area < 45:
        shops = []
    if shops:
        kind = shops[0]["k"]
    elif p and code[:1] in "0 1".split() and code.lstrip("0")[:1] in ("1", ""):
        kind = ("apartment" if code[:3] in ("104", "105", "111", "112") or p["units"] > 2 else "house") if main \
            else ("barn" if area > 110 else "garage" if area > 30 else "shed")
    elif p:
        text = desc.lower()
        kind = next((k for k, pat in [("church", "church|religi"), ("school", "school|educat"), ("farm", "farm|agric|horti"),
                                      ("community", "town|municip|charit|club"), ("office", "office|bank"),
                                      ("retail", "store|retail|commerc"), ("auto", "auto|garage|repair"),
                                      ("house", "resid|family|dwell")] if re.search(pat, text)), None)
        if kind is None:
            kind = "house" if code[:1] == "1" else "community" if code[:1] == "9" else "office" if code[:1] == "3" else "barn"
        if not main and area < 60:
            kind = "shed"
        elif not main and area < 250 and kind in ("church", "community"):
            kind = "house"  # e.g. the camp cottages at Asbury Grove
    else:
        kind = "house" if 60 <= area < 450 else "shed" if area < 60 else "office"

    g = rectify(b["poly"])
    entry = {"k": kind, "p": coords(g.exterior.coords[:-1])}
    if p and a.get("SITE_ADDR"):
        entry["a"] = str(a["SITE_ADDR"]).title().strip()
    if kind in ("house", "apartment"):
        entry["st"] = (a.get("STYLE") or "").title()
        entry["yr"] = int(a.get("YEAR_BUILT") or 0)
        entry["fl"] = max(1, min(3, math.floor(float(a.get("STORIES") or 1) + 0.01)))
        entry["rm"] = int(a.get("NUM_ROOMS") or 0)
        value = float(a.get("BLDG_VAL") or 0)
        entry["w"] = 2 if value > 900_000 else 0 if 0 < value < 300_000 else 1  # wealth tier
    if shops:
        entry["s"] = [[s["k"], s["n"]] for s in sorted(shops, key=lambda s: s["p"])]
    if b["name"]:
        entry["n"] = b["name"]
    out_b.append(entry)

# ---------------------------------------------------------------- roads, water, land
ROAD_W = {"motorway": 14, "primary": 9, "secondary": 8, "tertiary": 7, "residential": 6, "unclassified": 6,
          "unknown": 4, "service": 4, "track": 3, "footway": 2, "path": 2, "cycleway": 2, "steps": 2}
roads = []
for r in rows("segment"):
    g = from_lonlat(r["geometry"]).intersection(AREA)
    cls = "rail" if r["subtype"] == "rail" else r["class"]
    width = 4 if cls == "rail" else ROAD_W.get(cls)
    if not width:
        continue
    for line in lines(g):
        line = line.simplify(0.8)
        entry = {"c": cls, "w": width, "p": coords(line.coords)}
        name = (r.get("names") or {}).get("primary") if r.get("names") else None
        if name:
            entry["n"] = name
        roads.append(entry)

areas = []  # [terrain, ring]; later entries paint over earlier ones
waterlines = []


def add_area(kind, geom):
    for poly in polys(geom.intersection(AREA)):
        if poly.area > 20:
            areas.append([kind, coords(poly.simplify(1.0).exterior.coords[:-1])])


LAND_USE = {"fairway": "lawn", "green": "lawn", "tee": "lawn", "rough": "meadow", "bunker": "sand", "meadow": "meadow",
            "farmland": "farm", "park": "lawn", "grass": "lawn", "pitch": "lawn", "playground": "lawn"}
for name, table in (("land", {"wood": "forest", "wetland": "marsh", "grass": "meadow"}), ("land_use", LAND_USE)):
    for r in rows(name):
        kind = table.get(r.get("class"))
        if kind:
            add_area(kind, from_lonlat(r["geometry"]))
for r in rows("infrastructure"):
    if r.get("class") == "parking":
        add_area("lot", from_lonlat(r["geometry"]))
for r in rows("water"):
    g = from_lonlat(r["geometry"])
    if g.geom_type in ("Polygon", "MultiPolygon"):
        add_area("pool" if r.get("class") == "swimming_pool" else "water", g)
    else:
        for line in lines(g.intersection(AREA)):
            waterlines.append({"w": 6 if r.get("class") == "river" else 2, "p": coords(line.simplify(1.0).coords)})

# Parcel outlines give yards a lawn; everything unclaimed stays woodland in-game.
yards = []
for p in parcels:
    if str(p["a"]["USE_CODE"]).lstrip("0").startswith("1") and p["geom"].area < 12_000:
        for poly in polys(p["geom"].intersection(AREA)):
            yards.append(coords(poly.simplify(1.5).exterior.coords[:-1]))

data = {"w": W, "h": H, "buildings": out_b, "roads": roads, "areas": areas, "streams": waterlines, "yards": yards}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w") as f:
    f.write("// Generated by tools/build_map.py. Parcels: MassGIS. Buildings/roads: Overture Maps, (c) OpenStreetMap contributors (ODbL).\n")
    f.write("window.MAP=" + json.dumps(data, separators=(",", ":")) + ";\n")

print(W, H, "buildings", len(out_b), "roads", len(roads), "areas", len(areas), "bytes", os.path.getsize(OUT))
print(collections.Counter(b["k"] for b in out_b).most_common())
for b in out_b:
    if "s" in b:
        print(" ", b.get("a"), b["s"])
