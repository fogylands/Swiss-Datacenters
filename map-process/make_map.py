"""
How the Lugano map on the bill is made.
Run:  python3 make_map.py   (then reload the website)

It loads the real lake, river, streets and railway once, simplifies them to 45 degree lines and writes
  ../map-data.js   the map on the bill (never edit this file by hand, it is overwritten)
  process.html     one picture per step

Data: OpenStreetMap contributors, routes from routing.openstreetmap.de
"""
import heapq, json, math, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
SERVER = "https://nominatim.openstreetmap.org/lookup?format=geojson&polygon_geojson=1&osm_ids="
LAKE = ("lake-osm.json", "R1342576")      # file name, OpenStreetMap relation
RIVER = ("river-osm.json", "R4807950")    # Cassarate

# the section of the map
CENTER_LON = 8.9545      # longitude in the middle
TOP_LAT = 46.0285        # latitude at the top
W, H = 660, 600         # size of the map in px
PX_PER_KM = 132         # zoom: bigger number = smaller section
TOLERANCE = 10           # px: details smaller than this disappear
GRID = 10               # px: points snap to this grid

# longitude, latitude, label position on the bill
# (r = right, l = left, t = top, b = bottom, bl = bottom left, tl = top left, tr = top right,
# or exact: [px to the right, px down, "start" / "middle" / "end"])
PLACES = {
    "CSCS": (8.96004, 46.02447, "l"),
    "University": (8.95812, 46.01091, "l"),
    "Parco Ciani": (8.95993, 46.00392, [0, 42, "middle"]),
    "Piazza Riforma": (8.95164, 46.00363, [2, -21, "start"]),
    "LAC": (8.94808, 45.99948, "l"),
    "Station": (8.94685, 46.00550, "tr"),
    "Massagno": (8.94437, 46.01270, [35, 13, "start"]),
    "Vezia": (8.93462, 46.02465, "r"),          # where the railway passes Vezia
    "Savosa": (8.94114, 46.01812, "r"),
    "Pregassona": (8.97443, 46.01905, "r"),
    "Viganello": (8.96743, 46.01330, "r"),
    "Cassarate": (8.97040, 46.00726, "r"),
    "Lido": (8.96332, 46.00471, [-2, 27, "start"]),
    "Besso": (8.93833, 46.00652, "tl"),
    "Sorengo": (8.93698, 45.99823, "r"),
    "Porza": (8.95344, 46.02707, "t"),
    "Canobbio": (8.96725, 46.03500, "r"),       # outside the section, only its road is visible
    "Castagnola": (8.97800, 46.00130, "r"),
    "Breganzona": (8.92845, 46.00647, "t"),
    "Paradiso": (8.94620, 45.98973, "r")
}
# one route per vehicle. back = True: to the last place and back again, False: a loop
ROUTES = {
    "ebike": {"by": "bike", "back": False, "stops": ["CSCS", "University", "Parco Ciani", "Piazza Riforma", "LAC", "Station", "Massagno", "CSCS"]},
    "train": {"by": "rail", "back": True, "stops": ["Station", "Vezia"]},
    "car": {"by": "car", "back": True, "stops": ["CSCS", "Pregassona", "Viganello", "Cassarate", "Lido"]}
}
# other roads, only thin lines
SIDE_ROADS = [
    ("CSCS", "Canobbio"), ("CSCS", "Porza"), ("Porza", "Savosa"), ("Savosa", "Massagno"),
    ("Cassarate", "Castagnola"), ("Parco Ciani", "Lido"), ("Station", "Besso"), ("Besso", "Massagno"),
    ("Besso", "Breganzona"), ("Besso", "Sorengo"), ("LAC", "Paradiso")]


# ---------- coordinates to pixels ----------
def project(p):
    """1 degree = 77.2 km east-west and 111.2 km north-south around Lugano"""
    return (W / 2 + (p[0] - CENTER_LON) * 77.2 * PX_PER_KM, 12 + (TOP_LAT - p[1]) * 111.2 * PX_PER_KM)


# ---------- step 1: read the detailed shapes ----------
def download(url, data=None):
    """uses curl (part of macOS), because Python from python.org often has no certificates"""
    command = ["curl", "--fail", "--silent", "--show-error", "--location", "--max-time", "60", "--user-agent", "map-prep-script/1.0"]
    answer = subprocess.run(command + (["--data-urlencode", data] if data else []) + [url], capture_output=True, text=True)
    if answer.returncode:
        sys.exit("Download failed, please try again later: " + answer.stderr.strip())
    return json.loads(answer.stdout)


def save(file, content):
    with open(file, "w") as out:
        json.dump(content, out)


def load(source):
    file, relation = source
    file = os.path.join(HERE, file)
    if not os.path.exists(file):
        save(file, download(SERVER + relation))
    return json.load(open(file))["features"][0]["geometry"]


def load_lakes():
    shape = load(LAKE)
    polygons = [shape["coordinates"]] if shape["type"] == "Polygon" else shape["coordinates"]
    return [[project(p) for p in polygon[0][:-1]] for polygon in polygons]    # [0] = outer shoreline


def load_river():
    shape = load(RIVER)
    lines = [shape["coordinates"]] if shape["type"] == "LineString" else shape["coordinates"]
    lines = [[project(p) for p in line] for line in lines]
    # keep only the part near the map
    return [[p for p in line if -150 < p[0] < W + 150 and -150 < p[1] < H + 150] for line in lines]


def load_road(a, b, by):
    """the real way from a to b: (km, points)"""
    if by == "rail":
        return railway(PLACES[a], PLACES[b])
    file = os.path.join(HERE, "roads-osm.json")
    known = json.load(open(file)) if os.path.exists(file) else {}
    way = "%f,%f;%f,%f" % (*PLACES[a][:2], *PLACES[b][:2])
    key = by + " " + way
    if key not in known:
        time.sleep(1)                        # be polite to the free server
        url = "https://routing.openstreetmap.de/routed-%s/route/v1/driving/%s?overview=full&geometries=geojson" % (by, way)
        route = download(url)["routes"][0]
        known[key] = {"km": route["distance"] / 1000, "line": route["geometry"]["coordinates"]}
        save(file, known)
    return known[key]["km"], [project(p) for p in known[key]["line"]]


def railway(a, b):
    """the shortest way along the real tracks"""
    file = os.path.join(HERE, "railway-osm.json")
    if not os.path.exists(file):
        query = '[out:json][timeout:30];way["railway"="rail"]["usage"="main"](45.995,8.925,46.035,8.96);out geom tags;'
        save(file, download("https://overpass-api.de/api/interpreter", "data=" + query))
    km = lambda p, q: math.hypot((p[0] - q[0]) * 77.2, (p[1] - q[1]) * 111.2)
    tracks = {}
    for way in json.load(open(file))["elements"]:
        points = [(p["lon"], p["lat"]) for p in way["geometry"]]
        for p, q in zip(points, points[1:]):
            tracks.setdefault(p, []).append(q)
            tracks.setdefault(q, []).append(p)
    best = None
    near = lambda place: sorted(tracks, key=lambda p: km(p, place))[:8]      # parallel tracks: try several
    goals = set(near(b))
    for start in near(a):
        queue, seen = [(0, start, (start,))], set()
        while queue:
            length, p, line = heapq.heappop(queue)
            if p in goals:
                if best is None or length < best[0]:
                    best = (length, [project(q) for q in line])
                break
            if p in seen:
                continue
            seen.add(p)
            for q in tracks[p]:
                if q not in seen:
                    heapq.heappush(queue, (length + km(p, q), q, line + (q,)))
    if best is None:
        sys.exit("No railway found between these places.")
    return best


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
MARGIN = 12     # px: places on land should stay this far from the drawn shore (or their real distance, if closer)


def corner(a, b, straight_first):
    """a slanted line becomes one diagonal and one straight part: this is the point between them"""
    dx, dy = b[0] - a[0], b[1] - a[1]
    m = min(abs(dx), abs(dy))
    if m == 0 or abs(dx) == abs(dy):
        return None                          # already horizontal, vertical or 45 degrees
    mx, my = math.copysign(m, dx), math.copysign(m, dy)
    return (b[0] - mx, b[1] - my) if straight_first else (a[0] + mx, a[1] + my)


def distance_to_line(p, points, closed):
    best = math.inf
    for a, b in zip(points, points[1:] + (points[:1] if closed else [])):
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = dx * dx + dy * dy
        t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length)) if length else 0
        best = min(best, math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy))
    return best


def in_water(p, ring):
    inside = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            inside = not inside
    return inside


def draw(points, order, closed):
    ends = points[1:] + (points[:1] if closed else [])
    out = []
    for a, b, straight_first in zip(points, ends, order):
        for q in (a, corner(a, b, straight_first)):
            if q and (not out or q != out[-1]):
                out.append(q)
    if not closed:
        out.append(points[-1])
    elif out[0] == out[-1]:
        out.pop()
    again = True
    while again:                             # remove points in the middle of a straight line
        again = False
        for i in range(0 if closed else 1, len(out) if closed else len(out) - 1):
            a, b, c = out[i - 1], out[i], out[(i + 1) % len(out)]
            if (b[0] - a[0]) * (c[1] - b[1]) == (b[1] - a[1]) * (c[0] - b[0]):
                out.pop(i); again = True
                break
    return out


def angular(points, real, closed=True, places=None, exact=None):
    """real = the detailed shape, places = {name: (x, y)} that must stay on their side of the shore (exact = their real position)"""
    points = [p for i, p in enumerate(points) if i == 0 or p != points[i - 1]]
    if closed and points[0] == points[-1]:
        points.pop()
    ends = points[1:] + (points[:1] if closed else [])

    # 1. for every line: take the corner that is closer to the real shape
    order = []
    for a, b in zip(points, ends):
        diagonal, straight = corner(a, b, False), corner(a, b, True)
        order.append(bool(diagonal) and distance_to_line(straight, real, closed) < distance_to_line(diagonal, real, closed))
    if not places:
        return draw(points, order, closed)

    # 2. compare every place with the real shape and turn corners around until it fits
    truth = {n: (in_water(p, real), min(distance_to_line(p, real, True), MARGIN)) for n, p in (exact or places).items()}

    def problems(shape):
        found = {}
        for name, p in places.items():
            water, wanted = truth[name]
            d = distance_to_line(p, shape, True)
            if in_water(p, shape) != water:
                found[name] = 1000 + d       # wrong side: worst
            elif d < wanted - 1:
                found[name] = wanted - d     # right side, but too close to the shore
        return found

    best = problems(draw(points, order, True))
    better = True
    while best and better:
        better = False
        for i in range(len(order)):
            order[i] = not order[i]
            now = problems(draw(points, order, True))
            if sum(now.values()) < sum(best.values()) - 0.01:
                best, better = now, True
            else:
                order[i] = not order[i]
    for name, size in best.items():
        if size >= 1000:
            print("WARNING: " + name + " is on the wrong side of the shore. Try a smaller GRID or TOLERANCE.", file=sys.stderr)
        else:
            print("Note: " + name + " is drawn %d px closer to the shore than it should be." % round(size), file=sys.stderr)
    return draw(points, order, True)


def drop_nicks(ring, places):
    """removes tiny dents in the shore (not deeper than one grid step), if the line stays at 45 degrees"""
    i = 0
    while i < len(ring) and len(ring) > 8:
        r = ring[i:] + ring[:i]
        a, dent, d = r[0], r[1:3], r[3]
        dx, dy = abs(a[0] - d[0]), abs(a[1] - d[1])
        straight = dx == 0 or dy == 0 or dx == dy
        shorter = [a] + r[3:]
        if straight and max(dx, dy) <= 3 * GRID and all(distance_to_line(p, [a, d], False) <= GRID for p in dent) \
                and all(in_water(p, r) == in_water(p, shorter) for p in places.values()):
            ring, i = shorter, 0
        else:
            i += 1
    return ring


# ---------- roads and river: find the best way with only 45 degree turns ----------
STEP = 5                # px: size of one step, places sit on this grid too
ROAD_REACH = 30         # px: never further away from the real road than this
ROAD_GAP = 14           # px: wished distance to other roads and places
RIVER_REACH = 40
RIVER_GAP = 15
BEND = {0: 0, 1: 14, 2: 45}                  # price of a turn: none, 45 degrees, 90 degrees; sharper is not allowed


def on_step(p):
    return (round(p[0] / STEP) * STEP, round(p[1] / STEP) * STEP)


def find_way(start, is_goal, price):
    """tries all ways from the start to the goal and takes the cheapest (Dijkstra)"""
    prices = {}
    turns = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
    queue, cost, before = [(0, start, -1)], {(start, -1): 0}, {}
    while queue:
        total, p, way = heapq.heappop(queue)
        if total > cost[(p, way)]:
            continue
        if is_goal(p):
            line, state = [p], (p, way)
            while state in before:
                state = before[state]
                line.append(state[0])
            return draw(line[::-1], [False] * len(line), False)
        for i, (dx, dy) in enumerate(turns):
            turn = 0 if way == -1 else min((i - way) % 8, (way - i) % 8)
            q = (p[0] + dx * STEP, p[1] + dy * STEP)
            if turn > 2:
                continue
            if q not in prices:
                prices[q] = price(q)         # how bad is it to pass this point? None = not allowed
            if prices[q] is None:
                continue
            new = total + BEND[turn] + math.hypot(dx, dy) * STEP * prices[q]
            if new < cost.get((q, i), math.inf):
                cost[(q, i)] = new
                before[(q, i)] = (p, way)
                heapq.heappush(queue, (new, q, i))
    return None


def find_road(a, b, real, xy, lake, others):
    """others = roads that are already drawn"""
    start, end = xy[a], xy[b]
    places = [p for n, p in xy.items() if n not in (a, b)]

    def price(p):
        if p == end:
            return 1
        off = distance_to_line(p, real, False)
        ends = min(math.dist(p, start), math.dist(p, end))
        if off > ROAD_REACH and ends > ROAD_REACH:
            return None
        place = min(math.dist(p, q) for q in places)
        other = min((distance_to_line(p, o, False) for o in others), default=math.inf) if ends > 20 else math.inf
        return (1 + (off / 10) ** 2 * 0.4 + max(0, 1 - other / ROAD_GAP) * 5
                + max(0, 1 - place / ROAD_GAP) * 25 + (6 if in_water(p, lake) else 0))

    line = find_way(start, lambda p: p == end, price)
    if line is None:
        print("WARNING: no way found from %s to %s. Try a bigger ROAD_REACH." % (a, b), file=sys.stderr)
        return [start, end]
    return line


def find_river(real, lake, roads, xy):
    def price(p):
        off = distance_to_line(p, real, False)
        if off > RIVER_REACH:
            return None
        other = min(distance_to_line(p, r, False) for r in roads)
        place = min(math.dist(p, q) for q in xy.values())
        return (1 + (off / 10) ** 2 * 0.4 + max(0, 1 - other / RIVER_GAP) * 8
                + max(0, 1 - place / RIVER_GAP) * 25)

    mouth = on_step(real[-1])
    line = find_way(on_step(real[0]), lambda p: p == mouth or (math.dist(p, mouth) < 25 and in_water(p, lake)), price)
    if line is None:
        print("WARNING: no way found for the river. Try a bigger RIVER_REACH.", file=sys.stderr)
        return real
    return line


def east_of(p, line):
    """is the place east of the river?"""
    start, end = line[0], line[-1]
    return in_water(p, list(line) + [(end[0], 1e5), (1e5, 1e5), (1e5, -1e5), (start[0], -1e5)])


def check_river(line, real, xy, exact):
    for name in xy:
        if east_of(xy[name], line) != east_of(exact[name], real):
            print("WARNING: " + name + " is on the wrong side of the river. Try a smaller RIVER_GAP.", file=sys.stderr)


def road(points):
    """SVG path with soft corners, same as roadPath() in map.js"""
    d = "M%g %g" % tuple(points[0])
    for a, b, c in zip(points, points[1:], points[2:]):
        before, after = math.dist(a, b), math.dist(b, c)
        r = min(8, before / 2, after / 2)
        d += " L%g %g Q%g %g %g %g" % (b[0] + (a[0] - b[0]) / before * r, b[1] + (a[1] - b[1]) / before * r, *b,
                                       b[0] + (c[0] - b[0]) / after * r, b[1] + (c[1] - b[1]) / after * r)
    return d + " L%g %g" % tuple(points[-1])


def write_map_data(lakes, rivers, xy, trips, side):
    js = lambda x: json.dumps(x, ensure_ascii=False)
    number = lambda points: [[round(x), round(y)] for x, y in points]
    out = "// made by map-process/make_map.py: do not edit, it is overwritten (\u00a9 OpenStreetMap contributors)\n\n"
    out += "const MAP_LAKE = " + js("".join(path(r) for r in lakes)) + ";\n"
    out += "const MAP_RIVER = " + js("".join(path(l, False) for l in rivers)) + ";\n\n"
    out += "// place: [x, y, label position]\nconst MAP_PLACES = {\n"
    out += ",\n".join("  %s: %s" % (js(n), js([round(p[0]), round(p[1]), PLACES[n][2]])) for n, p in xy.items()) + "\n};\n\n"
    out += "// one route per vehicle, roads: [from, to, km, points of the line]\nconst MAP_ROUTES = {\n"
    out += ",\n".join("  %s: { backAndForth: %s, roads: [\n%s\n  ] }" % (v, js(ROUTES[v]["back"]),
        ",\n".join("    " + js([a, b, round(km, 2), number(line)]) for a, b, km, real, line in roads)) for v, roads in trips.items()) + "\n};\n\n"
    out += "// other roads: [from, to, points of the line]\nconst MAP_SIDE_ROADS = [\n"
    out += ",\n".join("  " + js([a, b, number(line)]) for a, b, km, real, line in side) + "\n];\n"
    open(os.path.join(HERE, "..", "map-data.js"), "w", encoding="utf-8").write(out)


# ---------- the pictures ----------
def path(points, closed=True):
    return "M" + " ".join("%g,%g" % tuple(p) for p in points) + ("Z" if closed else "")


def river_svg(lines):
    return '<path class="river" d="' + "".join(path(l, False) for l in lines) + '"/>'


def lake_svg(shapes, dots=True, size=3):
    s = '<path class="lake" d="' + "".join(path(r) for r in shapes) + '"/>'
    if dots:
        s += "".join('<circle class="point" cx="%g" cy="%g" r="%g"/>' % (*p, size) for r in shapes for p in r)
    return s


def main():
    raw = load_lakes()
    fewer = [simplify(r) for r in raw]
    snapped = [snap(r) for r in fewer]
    river = load_river()
    river2 = [drop_details(l) for l in river]
    river3 = [snap(l) for l in river2]
    exact = {n: project(p) for n, p in PLACES.items()}
    xy = {n: on_step(p) for n, p in exact.items()}
    final = [drop_nicks(angular(r, real, True, xy, exact), xy) for r, real in zip(snapped, raw)]

    drawn = []
    def simplify_road(a, b, by):
        km, real = load_road(a, b, by)
        line = find_road(a, b, real, xy, final[0], drawn)
        drawn.append(line)
        return a, b, km, real, line
    trips = {v: [simplify_road(a, b, t["by"]) for a, b in zip(t["stops"], t["stops"][1:])] for v, t in ROUTES.items()}
    side = [simplify_road(a, b, "bike") for a, b in SIDE_ROADS]
    river4 = [find_river(l, final[0], drawn, xy) for l in river]
    for line, real in zip(river4, river):
        check_river(line, real, xy, exact)
    write_map_data(final, river4, xy, trips, side)

    grid = "".join('<path class="grid" d="M%d 0V%d"/>' % (x, H) for x in range(0, W + 1, GRID))
    grid += "".join('<path class="grid" d="M0 %dH%d"/>' % (y, W) for y in range(0, H + 1, GRID))
    dots = "".join('<circle class="place" cx="%d" cy="%d" r="6"/>' % p for p in xy.values())
    names = "".join('<text x="%d" y="%d">%s</text>' % (xy[n][0] + 12, xy[n][1] + 6, n)
                    for n in ("CSCS", "University", "LAC", "Station", "Massagno", "Viganello", "Cassarate"))
    every = [(v, r) for v, roads in trips.items() for r in roads]
    real_roads = "".join('<path class="road" d="%s"/>' % path(r[3], False) for r in side)
    real_roads += "".join('<path class="route %s" d="%s"/>' % (v, path(r[3], False)) for v, r in every)
    thin = "".join('<path class="road" d="%s"/>' % road(r[4]) for r in side)
    thick = "".join('<path class="route %s" d="%s"/>' % (v, road(r[4])) for v, r in every)

    count = lambda shapes: sum(len(r) for r in shapes)
    steps = [
        ("Real outline", "Lake Lugano from OpenStreetMap: %d points." % count(raw), river_svg(river) + lake_svg(raw, size=1.5)),
        ("Fewer points", "Details smaller than about %d m are removed: %d points left." % (TOLERANCE / PX_PER_KM * 1000, count(fewer)), river_svg(river2) + lake_svg(fewer)),
        ("Snap to a grid", "Every point moves to the nearest grid crossing, about %d m apart." % (GRID / PX_PER_KM * 1000), river_svg(river3) + lake_svg(snapped, False) + grid + lake_svg(snapped).split("/>", 1)[1]),
        ("Only 45\u00b0 angles", "Slanted lines become one diagonal and one straight part. The river makes room for the routes.", river_svg(river4) + lake_svg(final)),
        ("Real roads", "The real way between the places. Black: e-bike, light blue: railway, yellow: car.", river_svg(river) + lake_svg(raw, False) + real_roads + dots + names),
        ("Simple roads", "The script looks for the best way with only 45\u00b0 turns: close to the real road, with few bends and enough space.", river_svg(river4) + lake_svg(final, False) + thin + thick + dots + names),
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
.river { fill: none; stroke: #F2EEE3; stroke-width: 6; stroke-linejoin: round; }
.point { fill: #1A1A1A; }
.grid { stroke: #1A1A1A; stroke-width: 0.5; stroke-opacity: 0.3; }
.road { fill: none; stroke: #1A1A1A; stroke-width: 2; stroke-opacity: 0.6; }
.route { fill: none; stroke: #1A1A1A; stroke-width: 6; stroke-linejoin: round; }
.route.train { stroke: #A9CBE6; }
.route.car { stroke: #F5C400; }
.place { fill: #F2EEE3; stroke: #1A1A1A; stroke-width: 2; }
text { font-size: 18px; fill: #1A1A1A; }
footer { font-size: 12px; margin-top: 28px; }
</style></head><body><h1>How the Lugano map was made</h1><main>""" + figures + """</main>
<footer>Lake, river, places, roads and railway: \u00a9 OpenStreetMap contributors.</footer></body></html>"""
    open(os.path.join(HERE, "process.html"), "w", encoding="utf-8").write(html)
    print("Done: map-data.js and process.html are up to date.")
    for v, roads in trips.items():
        print("  %s: %.1f km" % (v, sum(r[2] for r in roads)))


if __name__ == "__main__":
    main()
