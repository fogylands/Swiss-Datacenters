// =====================================================
// MAP ON THE BILL: how far would an e-bike get around Lugano?
// Used by showBill() in script.js
// =====================================================

const EBIKE_WH_PER_KM = 7;    // electricity an e-bike uses per km (estimate, the rider pedals too)
const MAP_START = "CSCS";     // the supercomputer centre, Via Trevano 131, Lugano

// simplified lake shape (from swiss-maps / Federal Statistical Office, swisstopo)
const MAP_LAKE = "M420,350 410,340 400,340 380,360 380,410 390,420 400,420 390,430 390,500 440,550 440,580 420,600 420,620 410,610 410,550 370,510 350,510 300,560 300,570 270,600 260,600 240,620 240,630 230,620 230,570 220,560 210,560 210,520 220,510 220,480 210,470 210,450 180,450 170,440 170,430 160,420 150,420 140,410 130,410 150,390 160,400 170,400 160,410 160,420 170,430 180,430 190,420 210,420 200,410 200,390 220,370 220,330 250,300 260,310 260,320 230,350 230,370 240,380 240,440 230,450 230,520 270,560 290,540 300,540 340,500 340,460 370,460 360,450 360,410 370,400 370,320 360,310 350,310 370,290 370,280 380,270 400,270 420,290 440,290 460,270 490,270 560,200 710,200 750,160 770,160 790,180 790,190 720,260 710,260 700,250 580,250 550,280 540,280 470,350ZM150,-250 100,-200 0,-200 -100,-100 -110,-100 -130,-80 -170,-80 -180,-70 -180,-50 -210,-20 -210,-10 -180,20 -180,140 -140,180 -140,200 -150,210 -150,260 -190,300 -200,300 -240,340 -240,360 -330,450 -350,450 -360,460 -360,490 -370,500 -390,500 -450,560 -470,560 -480,570 -480,590 -460,610 -470,620 -500,620 -520,640 -520,670 -510,680 -510,700 -520,710 -520,720 -480,760 -480,800 -470,810 -460,810 -440,830 -440,900 -470,930 -490,930 -490,970 -520,1000 -580,1000 -600,1020 -600,1070 -580,1090 -580,1100 -560,1100 -560,1130 -500,1190 -500,1260 -510,1270 -540,1270 -560,1250 -560,1220 -600,1180 -600,1130 -630,1100 -640,1100 -660,1080 -660,1000 -640,980 -640,940 -630,950 -620,950 -590,920 -590,890 -570,870 -570,860 -580,850 -580,770 -620,730 -620,710 -660,670 -700,670 -740,630 -740,590 -790,540 -800,540 -750,490 -710,530 -660,530 -600,590 -570,560 -570,510 -560,500 -530,500 -470,440 -460,440 -440,420 -440,390 -320,270 -320,220 -300,200 -260,200 -230,170 -280,120 -280,-40 -180,-140 -180,-230 -150,-260 -100,-260 -70,-230 -50,-230 -30,-250 -10,-250 -10,-320 20,-350 90,-350 120,-320 120,-300 130,-310 130,-260 140,-250Z";
// place: [x, y, label position (r = right, l = left, t = top, b = bottom, bl = bottom left)]
const MAP_PLACES = {
  // on the route
  "CSCS": [380, 202, "r"],       "Lugano": [358, 276, "r"],     "Paradiso": [345, 326, "r"],
  "Melide": [349, 452, "r"],     "Morcote": [268, 565, "r"],   "Figino": [246, 467, "r"],
  "Grancia": [299, 405, "l"],    "Sorengo": [323, 296, "l"],   "Massagno": [341, 241, "bl"],
  // around it
  "Bissone": [392, 465, "r"],    "Viganello": [398, 242, "r"],  "Castagnola": [424, 285, "b"],
  "Gandria": [485, 269, "t"],    "Bioggio": [250, 239, "l"],
  "Agno": [232, 301, "l"],       "Ponte Tresa": [130, 396, "l"], "Canobbio": [397, 165, "r"],
  "Tesserete": [395, 50, "r"],   "Sonvico": [455, 82, "r"],     "Taverne": [292, 56, "l"]
};

// the route (thick line): [from, to, km] (cycling distances from OpenStreetMap)
// a round trip: it ends where it starts, so it can be ridden as often as needed
const MAP_ROADS = [
  ["CSCS", "Lugano", 2.5],
  ["Lugano", "Paradiso", 1.9],
  ["Paradiso", "Melide", 5],
  ["Melide", "Morcote", 4.6],
  ["Morcote", "Figino", 4],
  ["Figino", "Grancia", 3],
  ["Grancia", "Sorengo", 4.2],
  ["Sorengo", "Massagno", 2.4],
  ["Massagno", "CSCS", 2.1]
];

// other roads, only drawn as thin lines: [from, to]
const MAP_SIDE_ROADS = [
  ["Melide", "Bissone"], ["CSCS", "Viganello"], ["Viganello", "Castagnola"], ["Castagnola", "Gandria"],
  ["Massagno", "Bioggio"], ["Bioggio", "Agno"], ["Agno", "Ponte Tresa"],
  ["Massagno", "Taverne"], ["CSCS", "Canobbio"], ["Canobbio", "Tesserete"], ["Canobbio", "Sonvico"]
];

// a road is drawn with one 45° part and one straight part, with a soft corner
function roadPath(a, b) {
  let dx = b[0] - a[0], dy = b[1] - a[1];
  let d = Math.min(Math.abs(dx), Math.abs(dy));
  let cx = a[0] + Math.sign(dx) * d, cy = a[1] + Math.sign(dy) * d;   // the corner
  let rest = Math.hypot(b[0] - cx, b[1] - cy), diag = d * Math.SQRT2;
  let r = Math.min(8, rest / 2, diag / 2);
  if (r < 1) return "M" + a[0] + " " + a[1] + " L" + b[0] + " " + b[1];
  let p1 = [cx + (a[0] - cx) / diag * r, cy + (a[1] - cy) / diag * r];
  let p2 = [cx + (b[0] - cx) / rest * r, cy + (b[1] - cy) / rest * r];
  return "M" + a[0] + " " + a[1] + " L" + p1.join(" ") + " Q" + cx + " " + cy + " " + p2.join(" ") + " L" + b[0] + " " + b[1];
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

function bikeMap(energyWh) {
  let km = energyWh / EBIKE_WH_PER_KM;

  // more than one round? count the full rounds, the dot shows the rest
  let round = MAP_ROADS.reduce((sum, road) => sum + road[2], 0);
  let rounds = Math.floor(km / round);
  let rest = km - rounds * round;

  // go along the route, road by road, until the electricity is used up
  let thin = "", thick = "", done = 0;
  let distance = { [MAP_START]: 0 };
  let end = { x: MAP_PLACES[MAP_START][0], y: MAP_PLACES[MAP_START][1] };
  MAP_ROADS.forEach(function ([from, to, length]) {
    let path = roadPath(MAP_PLACES[from], MAP_PLACES[to]);
    thin += '<path class="road" d="' + path + '"/>';
    let ridden = Math.min(km - done, length);   // km ridden on this road (first round)
    if (ridden > 0) {
      thick += '<path class="road ridden" pathLength="' + length +
        '" stroke-dasharray="' + ridden + " " + length * 2 + '" d="' + path + '"/>';
    }
    if (rest > done) end = pointOnPath(path, Math.min((rest - done) / length, 1));
    done += length;
    if (!(to in distance)) distance[to] = done;
  });

  MAP_SIDE_ROADS.forEach(function ([from, to]) {
    thin += '<path class="road" d="' + roadPath(MAP_PLACES[from], MAP_PLACES[to]) + '"/>';
  });

  const LABEL = { r: [13, 4, "start"], l: [-10, 4, "end"], t: [0, -10, "middle"],
                  b: [0, 19, "middle"], bl: [-8, 14, "end"] };
  let places = "";
  for (let name in MAP_PLACES) {
    let [x, y, side] = MAP_PLACES[name];
    let [dx, dy, anchor] = LABEL[side];
    let reached = distance[name] <= km ? " reached" : "";
    places += '<circle class="place' + reached + '" cx="' + x + '" cy="' + y + '" r="4.5"/>' +
      '<text class="' + reached + '" x="' + (x + dx) + '" y="' + (y + dy) + '" text-anchor="' + anchor + '">' + name + '</text>';
  }

  let info = "The big dot is where your electricity runs out";
  if (rounds > 0) info += ", after " + rounds + " full round" + (rounds === 1 ? "" : "s") + " and " + formatKm(rest);

  let label = formatKm(km);
  let tagWidth = label.length * 10 + 14;     // tag with the distance, left of the dot

  return '<div class="bikeMap">' +
    '<h3>Your quiz would take you ' + formatKm(km) + ' by e-bike.</h3>' +
    '<p>From CSCS in Lugano, home of the supercomputer that trained Apertus, on a round trip along the lake (' + round.toFixed(1) + ' km). ' + info + '.</p>' +
    '<svg viewBox="0 0 660 600" role="img" aria-label="Map of Lugano: ' + formatKm(km) + ' by e-bike on a round trip from CSCS">' +
      '<path class="lake" d="' + MAP_LAKE + '"/><text class="lakeName" x="600" y="239" text-anchor="middle">Lake Lugano</text>' +
      thin + thick + places +
      '<rect class="tag" x="' + (end.x - tagWidth - 14) + '" y="' + (end.y - 13) + '" width="' + tagWidth + '" height="26"/>' +
      '<text class="endLabel" x="' + (end.x - 14 - tagWidth / 2) + '" y="' + (end.y + 6) + '" text-anchor="middle">' + label + '</text>' +
      '<circle class="end" cx="' + end.x + '" cy="' + end.y + '" r="8"/>' +
      // scale bar: 32 px = 1 km
      '<path class="scaleBar" d="M30 566 v8 h64 v-8"/><text x="62" y="562" text-anchor="middle">2 km</text>' +
    '</svg></div>';
}
