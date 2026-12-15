// =====================================================
// MAP ON THE BILL: how far would one person get by e-bike, train and electric car?
// Used by showBill() in script.js
// =====================================================

// electricity for one person per km (Wh). size = radius of the dot: different sizes,
// so all three stay visible when they sit on the same spot
const VEHICLES = [
  { name: "E-bike",       className: "ebike", whPerKm: 7,   size: 10 },   // common range 7 – 10, the rider pedals too
  { name: "Train",        className: "train", whPerKm: 75,  size: 8 },    // estimate, one passenger's share
  { name: "Electric car", className: "car",   whPerKm: 171, size: 6 }     // Swiss average 2025 (Federal Office of Energy), driving alone
];
const VEHICLE_ICONS = {   // drawn around 0, 0
  ebike: '<path class="lines" d="M-5 3L-2 -3H4L0 3H-5M0 3L-2 -4M5 3L3 -5H5.5M-3.5 -4H-.5"/><circle class="lines" cx="-5" cy="3" r="3"/><circle class="lines" cx="5" cy="3" r="3"/>',
  train: '<path d="M-5 -7H5Q6 -7 6 -6V3Q6 5 4 5H-4Q-6 5 -6 3V-6Q-6 -7 -5 -7ZM-4 -5V-1H4V-5ZM-3 1.2A1 1 0 1 0 -3 3.2A1 1 0 1 0 -3 1.2ZM3 1.2A1 1 0 1 0 3 3.2A1 1 0 1 0 3 1.2ZM-4 6H-2L-3.5 8H-5.5ZM4 6H2L3.5 8H5.5Z"/>',
  car: '<path d="M-8 4V0Q-8 -1 -7 -1.2L-5 -1.6L-3 -5H3L6 -1.6L7.5 -1Q8 -.7 8 0V4ZM-3.6 -1.6H-.5V-3.9H-2.3ZM.6 -1.6H4.3L2.4 -3.9H.6Z"/><circle cx="-4.5" cy="4" r="2.2"/><circle cx="4.5" cy="4" r="2.2"/>'
};

// MAP_LAKE, MAP_RIVER, MAP_PLACES, MAP_ROUTES and MAP_SIDE_ROADS are in map-data.js,
// made with map-process/make_map.py

// a line through all points, with soft corners
function roadPath(points) {
  let d = "M" + points[0].join(" ");
  for (let i = 1; i < points.length - 1; i++) {
    let [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    let before = Math.hypot(a[0] - b[0], a[1] - b[1]), after = Math.hypot(c[0] - b[0], c[1] - b[1]);
    let r = Math.min(8, before / 2, after / 2);
    let p1 = [b[0] + (a[0] - b[0]) / before * r, b[1] + (a[1] - b[1]) / before * r];
    let p2 = [b[0] + (c[0] - b[0]) / after * r, b[1] + (c[1] - b[1]) / after * r];
    d += " L" + p1.join(" ") + " Q" + b.join(" ") + " " + p2.join(" ");
  }
  return d + " L" + points[points.length - 1].join(" ");
}

// 0.0103 km → "10 m", 3.896 km → "3.9 km"
function formatKm(km) {
  if (km === 0) return "0 m";
  if (km < 0.01) return (km * 1000).toFixed(1) + " m";
  if (km < 0.9995) return Math.round(km * 1000) + " m";
  return (km < 100 ? km.toFixed(1) : Math.round(km)) + " km";
}

// the point on a path after a part of its length (0 = start, 1 = end)
function pointOnPath(d, part) {
  let path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  return path.getPointAtLength(path.getTotalLength() * part);
}

// one vehicle on its route: the lines, the places it reaches and the point where it stops
function trip(vehicle, energyWh) {
  let route = MAP_ROUTES[vehicle.className];
  let km = energyWh / vehicle.whPerKm;
  let oneWay = route.roads.reduce((sum, road) => sum + road[2], 0);
  let round = route.backAndForth ? oneWay * 2 : oneWay;
  let rounds = Math.floor(km / round), rest = km - rounds * round;
  let position = rest > oneWay ? round - rest : rest;    // on the way back

  let thin = "", thick = "", done = 0, end = null, reached = [route.roads[0][0]];
  route.roads.forEach(function ([from, to, length, points]) {
    let path = roadPath(points);
    thin += '<path class="road" d="' + path + '"/>';
    let driven = Math.min(km - done, length);            // km on this road (first time)
    if (driven > 0) {
      let line = '" pathLength="' + length + '" stroke-dasharray="' + driven + " " + length * 2 + '" d="' + path + '"/>';
      thick += '<path class="road outline' + line + '<path class="road ridden ' + vehicle.className + line;
    }
    if (!end && position <= done + length) end = pointOnPath(path, Math.max(position - done, 0) / length);
    done += length;
    if (km >= done) reached.push(to);
  });
  return { vehicle, km, rounds, rest, thin, thick, reached, end: end || pointOnPath(roadPath(route.roads[0][3]), 0) };
}

function bikeMap(energyWh) {
  let trips = VEHICLES.map(v => trip(v, energyWh));
  let thin = trips.map(t => t.thin).join(""), thick = trips.map(t => t.thick).join("");
  let reachedPlaces = trips.flatMap(t => t.reached);

  MAP_SIDE_ROADS.forEach(function ([from, to, points]) {
    thin += '<path class="road" d="' + roadPath(points) + '"/>';
  });

  const LABEL = { r: [13, 4, "start"], l: [-10, 4, "end"], t: [0, -10, "middle"],
                  b: [0, 19, "middle"], bl: [-8, 14, "end"], tl: [-8, -7, "end"], tr: [9, -6, "start"] };
  let places = "";
  for (let name in MAP_PLACES) {
    let [x, y, side] = MAP_PLACES[name];
    let [dx, dy, anchor] = LABEL[side] || side;   // a letter or exact numbers
    let reached = reachedPlaces.includes(name) ? " reached" : "";
    places += '<circle class="place' + reached + '" cx="' + x + '" cy="' + y + '" r="4.5"/>' +
      '<text class="' + reached + '" x="' + (x + dx) + '" y="' + (y + dy) + '" text-anchor="' + anchor + '">' + name + '</text>';
  }

  let full = trips.filter(t => t.rounds > 0).map(t =>
    t.vehicle.name.toLowerCase() + " " + t.rounds + " full round" + (t.rounds === 1 ? "" : "s") + " and " + formatKm(t.rest));
  let info = "The dots show where the electricity runs out" + (full.length ? " (" + full.join(", ") + ")" : "");

  // one dot per vehicle on its route, and the list in the top right corner
  let dots = "", list = "";
  trips.forEach(function (t, i) {
    let v = t.vehicle, x = 534, y = 42 + i * 38;
    dots += '<circle class="dot ' + v.className + '" cx="' + t.end.x + '" cy="' + t.end.y + '" r="' + v.size + '"/>';
    list += '<circle class="dot ' + v.className + '" cx="' + x + '" cy="' + y + '" r="15"/>' +
      '<g class="icon ' + v.className + '" transform="translate(' + x + " " + y + ')">' + VEHICLE_ICONS[v.className] + '</g>' +
      '<text x="' + (x + 24) + '" y="' + (y - 4) + '">' + v.name + '</text>' +
      '<text class="far" x="' + (x + 24) + '" y="' + (y + 13) + '">' + formatKm(t.km) + '</text>';
  });

  return '<div class="bikeMap">' +
    '<h3>How far would your electricity take you?</h3>' +
    '<p>E-bike and car start at CSCS in Lugano, home of the supercomputer that trained Apertus. The train starts at Lugano station. ' + info + '.</p>' +
    '<svg viewBox="0 0 660 600" role="img" aria-label="Map of Lugano, distance per vehicle: ' +
      trips.map(t => t.vehicle.name + " " + formatKm(t.km)).join(", ") + '">' +
      '<path class="river" d="' + MAP_RIVER + '"/><path class="lake" d="' + MAP_LAKE + '"/><text class="lakeName" x="440" y="560" text-anchor="middle">Lake Lugano</text>' +
      thin + thick + places +
      dots + list +
      // scale bar: 132 px = 1 km
      '<path class="scaleBar" d="M564 566 v8 h66 v-8"/><text x="597" y="562" text-anchor="middle">500 m</text>' +
    '</svg></div>';
}
