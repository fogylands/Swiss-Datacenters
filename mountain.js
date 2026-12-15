// =====================================================
// MOUNTAIN ON THE BILL: if the whole country did this quiz at the same time,
// how many small brooks would have to flow to bring the water?
// Used by showBill() in script.js. Uses roadPath() from map.js
// =====================================================

const PEOPLE = 9000000;            // people in Switzerland, rounded
const BROOK_L_PER_SECOND = 1;      // litres per second in one small brook (rough assumption)
const MAX_LINES = 30;              // more lines than this: one line stands for 2, 5, 10, 20 … brooks

// outline of the mountain, from the top to the ground: [x, y]
const MOUNTAIN_LEFT  = [[330, 14], [296, 62], [272, 78], [226, 138], [190, 158], [112, 238], [40, 290]];
const MOUNTAIN_RIGHT = [[330, 14], [352, 50], [384, 82], [420, 112], [470, 170], [520, 198], [620, 290]];

// x of an outline at the height y
function outlineX(outline, y) {
  let i = outline.findIndex(p => p[1] >= y);
  if (i <= 0) return outline[0][0];
  let [x1, y1] = outline[i - 1], [x2, y2] = outline[i];
  return x1 + (x2 - x1) * (y - y1) / (y2 - y1);
}

// the streams sit side by side: part 0 = left edge of the mountain, 1 = right edge
function streamPath(part, gap) {
  let points = [];
  [104, 132, 158, 186, 212, 240, 266, 290].forEach(function (y, i) {
    let left = outlineX(MOUNTAIN_LEFT, y), right = outlineX(MOUNTAIN_RIGHT, y);
    let bend = Math.min(12, (right - left) * gap * 0.4) * (i % 2 ? 1 : -1);    // zigzag, smaller when there are many
    points.push([left + (right - left) * (0.08 + 0.84 * part) + bend, y]);
  });
  return roadPath(points);
}

// how many brooks one line stands for: 1, 2, 5, 10, 20, 50, 100 …
function brooksPerLine(brooks) {
  for (let power = 1; ; power *= 10) {
    for (let step of [1, 2, 5]) if (brooks / (step * power) <= MAX_LINES) return step * power;
  }
}

// 1071.4 → "1,071", small numbers keep one decimal: 3.6
function formatNumber(n) {
  if (n > 0 && n < 0.1) return "< 0.1";
  return n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US");
}

// waterMl = water of one person, seconds = how long the quiz took
function mountain(waterMl, seconds) {
  let litres = waterMl / 1000 * PEOPLE;
  let brooks = litres / (BROOK_L_PER_SECOND * Math.max(seconds, 1));
  let perLine = brooksPerLine(brooks);
  let streams = brooks / perLine;
  let drawn = Math.ceil(streams);
  let width = Math.max(1.5, Math.min(7, 110 / drawn));

  let lines = "";
  for (let i = 0; i < drawn; i++) {
    let d = streamPath((i + 0.5) / drawn, 1 / drawn);
    let full = Math.min(streams - i, 1);         // the last stream is only partly needed: it stops on the way down
    lines += '<path class="bed" d="' + d + '"/>' +
      '<path class="stream" stroke-width="' + width + '" pathLength="1" stroke-dasharray="' + full + ' 2" d="' + d + '"/>';
  }

  let number = formatNumber(brooks), total = formatNumber(litres);
  let time = (seconds >= 60 ? Math.floor(seconds / 60) + " min " : "") + Math.floor(seconds % 60) + " s";
  let brookWord = number === "1.0" ? "brook" : "brooks";
  let outline = [...MOUNTAIN_LEFT].reverse().concat(MOUNTAIN_RIGHT.slice(1));
  return '<div class="mountain">' +
    '<svg viewBox="0 0 660 290" role="img" aria-label="Mountain: ' + number + ' small ' + brookWord + ' needed for ' + total + ' litres of water">' +
      '<path class="behind" d="M0 290V214L58 168L92 186L150 128L260 290ZM400 290L520 120L556 152L590 134L660 206V290Z"/>' +
      '<path class="rock" d="M' + outline.map(p => p.join(" ")).join("L") + 'Z"/>' +
      '<path class="rockLight" d="M330 14L318 96L336 150L300 214L322 290H40L112 238L190 158L226 138L272 78L296 62Z"/>' +
      lines +
      '<path class="snow" d="M330 14L352 50L384 82L420 112L398 108L384 122L362 104L346 126L326 106L306 124L288 108L268 122L238 122L272 78L296 62Z"/>' +
      '<path class="snowShade" d="M330 14L352 50L384 82L420 112L398 108L384 122L362 104L346 126L333 113L340 76L326 52Z"/>' +
      '<text class="value" x="0" y="34">' + total + '<tspan class="unit"> litres</tspan></text>' +
      '<text x="0" y="52">water for all of Switzerland</text>' +
      '<text class="value" x="660" y="34" text-anchor="end">' + number + '</text>' +
      '<text x="660" y="52" text-anchor="end">small ' + brookWord + ' needed</text>' +
    '</svg>' +
    '<p>You used ' + waterMl.toFixed(1) + ' ml of water in ' + time + '. If all ' + PEOPLE / 1000000 +
      ' million people in Switzerland did this quiz like you at the same time, it would take ' + number + ' small ' + brookWord +
      ' to bring the water. One brook carries about ' + BROOK_L_PER_SECOND + ' litre per second.' +
      (perLine > 1 ? ' Each line on the mountain is ' + perLine.toLocaleString("en-US") + ' brooks.' : '') + '</p>' +
  '</div>';
}
