"""
How the Lugano map on the bill was made.
Run:  python3 make_map.py
It downloads the lake data once, simplifies it and writes process.html (one picture per step).
The last line it prints is the lake shape used as MAP_LAKE in map.js.

Data: lake and places from OpenStreetMap contributors
"""
import json, math, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "lake-osm.json")
URL = "https://nominatim.openstreetmap.org/lookup?osm_ids=R1342576&format=geojson&polygon_geojson=1"

W, H = 660, 600         # size of the map in px
PX_PER_KM = 32
TOLERANCE = 10           # px: details smaller than this disappear; 32 px = 1 km
GRID = 10               # px: points snap to this grid; 32 px = 1 km

# longitude, latitude
PLACES = {
    "CSCS": (8.96004, 46.02447),
    "Lugano": (8.95123, 46.00380),
    "Paradiso": (8.94620, 45.98973),
    "Melide": (8.94762, 45.95444),
    "Morcote": (8.91505, 45.92268),
    "Bissone": (8.96518, 45.95065),
    "Viganello": (8.96743, 46.01330),
    "Castagnola": (8.97800, 46.00130),
    "Gandria": (9.00278, 46.00574),
    "Massagno": (8.94437, 46.01270),
    "Bioggio": (8.90762, 46.01411),
    "Agno": (8.90022, 45.99686),
    "Ponte Tresa": (8.85903, 45.97015),
    "Canobbio": (8.96725, 46.03500),
    "Tesserete": (8.96645, 46.06738),
    "Sonvico": (8.99053, 46.05845),
    "Taverne": (8.92476, 46.06568)
}
ROUTE = ["CSCS", "Lugano", "Paradiso", "Melide", "Morcote"]
SIDE_ROADS = [
    ("Melide", "Bissone"), ("CSCS", "Viganello"), ("Viganello", "Castagnola"), ("Castagnola", "Gandria"),
    ("CSCS", "Massagno"), ("Massagno", "Bioggio"), ("Bioggio", "Agno"), ("Agno", "Ponte Tresa"),
    ("Massagno", "Taverne"), ("CSCS", "Canobbio"), ("Canobbio", "Tesserete"), ("Canobbio", "Sonvico")]


# ---------- coordinates to pixels ----------
def project(p):
    """1 degree = 77.2 km east-west and 111.2 km north-south around Lugano"""
    return (W / 2 + (p[0] - 8.94) * 77.2 * PX_PER_KM, 12 + (46.078 - p[1]) * 111.2 * PX_PER_KM)


# ---------- step 1: read the detailed shoreline of Lake Lugano ----------
def load_lakes():
    if not os.path.exists(DATA):
        request = urllib.request.Request(URL, headers={"User-Agent": "map-prep-script/1.0"})
        with urllib.request.urlopen(request) as answer, open(DATA, "wb") as file:
            file.write(answer.read())
    shape = json.load(open(DATA))["features"][0]["geometry"]
    polygons = [shape["coordinates"]] if shape["type"] == "Polygon" else shape["coordinates"]
    return [[project(p) for p in polygon[0][:-1]] for polygon in polygons]    # [0] = outer shoreline


# ---------- step 2: remove small details (Douglas-Peucker) ----------
def drop_details(points):
    if len(points) < 3:
        return points
    (ax, ay), (bx, by) = points[0], points[-1]
    length = math.hypot(bx - ax, by - ay)
    far, index = 0, 0
    for i in range(1, len(points) - 1):
        x, y = points[i]
        d = (abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length) if length else math.hypot(x - ax, y - ay)
        if d > far:
            far, index = d, i
    if far > TOLERANCE:
        return drop_details(points[:index + 1])[:-1] + drop_details(points[index:])
    return [points[0], points[-1]]


def simplify(r):
    i = max(range(len(r)), key=lambda i: math.dist(r[0], r[i]))     # split the ring in two halves
    return drop_details(r[:i + 1])[:-1] + drop_details(r[i:])


# ---------- step 3: snap to the grid ----------
def snap(points):
    return [(round(x / GRID) * GRID, round(y / GRID) * GRID) for x, y in points]


# ---------- step 4: only horizontal, vertical and 45 degree lines ----------
def angular(points):
    out = [points[0]]
    for q in points[1:]:
        x, y = out[-1]
        dx, dy = q[0] - x, q[1] - y
        m = min(abs(dx), abs(dy))
        if m and abs(dx) != abs(dy):
            out.append((x + math.copysign(m, dx), y + math.copysign(m, dy)))
        if q != out[-1]:
            out.append(q)
    if out[0] == out[-1]:
        out.pop()
    again = True
    while again:                             # remove points in the middle of a straight line
        again = False
        for i in range(len(out)):
            a, b, c = out[i - 1], out[i], out[(i + 1) % len(out)]
            if (b[0] - a[0]) * (c[1] - b[1]) == (b[1] - a[1]) * (c[0] - b[0]):
                out.pop(i); again = True
                break
    return out


# ---------- step 6: roads, same rule as roadPath() in map.js ----------
def road(a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = min(abs(dx), abs(dy))
    cx = a[0] + (math.copysign(d, dx) if dx else 0)
    cy = a[1] + (math.copysign(d, dy) if dy else 0)
    rest, diag = math.hypot(b[0] - cx, b[1] - cy), d * math.sqrt(2)
    r = min(8, rest / 2, diag / 2)
    if r < 1:
        return "M%g %g L%g %g" % (*a, *b)
    p = (cx + (a[0] - cx) / diag * r, cy + (a[1] - cy) / diag * r)
    q = (cx + (b[0] - cx) / rest * r, cy + (b[1] - cy) / rest * r)
    return "M%g %g L%g %g Q%g %g %g %g L%g %g" % (*a, *p, cx, cy, *q, *b)


# ---------- the pictures ----------
def path(points):
    return "M" + " ".join("%g,%g" % tuple(p) for p in points) + "Z"


def lake_svg(shapes, dots=True, size=3):
    s = '<path class="lake" d="' + "".join(path(r) for r in shapes) + '"/>'
    if dots:
        s += "".join('<circle class="point" cx="%g" cy="%g" r="%g"/>' % (*p, size) for r in shapes for p in r)
    return s


def main():
    raw = load_lakes()
    fewer = [simplify(r) for r in raw]
    snapped = [snap(r) for r in fewer]
    final = [angular(r) for r in snapped]
    xy = {n: tuple(round(v) for v in project(p)) for n, p in PLACES.items()}
    links = list(zip(ROUTE, ROUTE[1:])) + SIDE_ROADS

    grid = "".join('<path class="grid" d="M%d 0V%d"/>' % (x, H) for x in range(0, W + 1, GRID))
    grid += "".join('<path class="grid" d="M0 %dH%d"/>' % (y, W) for y in range(0, H + 1, GRID))
    dots = "".join('<circle class="place" cx="%d" cy="%d" r="6"/>' % p for p in xy.values())
    names = "".join('<text x="%d" y="%d">%s</text>' % (xy[n][0] + 12, xy[n][1] + 6, n)
                    for n in ("CSCS", "Lugano", "Melide", "Morcote", "Gandria", "Agno", "Ponte Tresa", "Taverne", "Sonvico"))
    direct = "".join('<path class="road" d="M%d %dL%d %d"/>' % (*xy[a], *xy[b]) for a, b in links)
    thin = "".join('<path class="road" d="%s"/>' % road(xy[a], xy[b]) for a, b in links)
    thick = "".join('<path class="route" d="%s"/>' % road(xy[a], xy[b]) for a, b in zip(ROUTE, ROUTE[1:]))

    count = lambda shapes: sum(len(r) for r in shapes)
    steps = [
        ("Real outline", "Lake Lugano from OpenStreetMap: %d points." % count(raw), lake_svg(raw, size=1)),
        ("Fewer points", "Details smaller than about %d m are removed: %d points left." % (TOLERANCE / PX_PER_KM * 1000, count(fewer)), lake_svg(fewer)),
        ("Snap to a grid", "Every point moves to the nearest grid crossing, about %d m apart." % (GRID / PX_PER_KM * 1000), lake_svg(snapped, False) + grid + lake_svg(snapped).split("/>", 1)[1]),
        ("Only 45\u00b0 angles", "Slanted lines become one diagonal and one straight part.", lake_svg(final)),
        ("Add the places", "Positions from OpenStreetMap, joined with straight lines.", lake_svg(final, False) + direct + dots + names),
        ("Bend the routes", "The same 45\u00b0 rule with soft corners. The trip gets the thick line.", lake_svg(final, False) + thin + thick + dots + names),
    ]
    figures = "".join('<figure><svg viewBox="0 0 %d %d" role="img" aria-label="%s">%s</svg><figcaption><b>%d. %s</b><br>%s</figcaption></figure>'
                      % (W, H, title, svg, i, title, text) for i, (title, text, svg) in enumerate(steps, 1))
    html = """<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>How the Lugano map was made</title>
<style>
body { margin: 0; padding: 32px; background: #F2EEE3; color: #1A1A1A; font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; }
h1 { font-size: 26px; margin: 0 0 24px; }
main { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr)); gap: 28px 24px; max-width: 1300px; }
figure { margin: 0; }
svg { display: block; width: 100%; height: auto; background: #E8412C; }
figcaption { font-size: 14px; line-height: 1.45; margin-top: 10px; }
figcaption b { font-size: 16px; }
.lake { fill: #F2EEE3; }
.point { fill: #1A1A1A; }
.grid { stroke: #1A1A1A; stroke-width: 0.5; stroke-opacity: 0.3; }
.road { fill: none; stroke: #1A1A1A; stroke-width: 2; stroke-opacity: 0.6; }
.route { fill: none; stroke: #1A1A1A; stroke-width: 7; stroke-linejoin: round; }
.place { fill: #F2EEE3; stroke: #1A1A1A; stroke-width: 2; }
text { font-size: 18px; fill: #1A1A1A; }
footer { font-size: 12px; margin-top: 28px; }
</style></head><body><h1>How the Lugano map was made</h1><main>""" + figures + """</main>
<footer>Lake and places: \u00a9 OpenStreetMap contributors.</footer></body></html>"""
    open(os.path.join(HERE, "process.html"), "w", encoding="utf-8").write(html)
    print("".join(path(r) for r in final))


if __name__ == "__main__":
    main()
