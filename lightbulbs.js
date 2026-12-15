// =====================================================
// LIGHT BULBS ON THE BILL: how many could you light for one minute with the electricity you used?
// Used by showBill() in script.js. Uses formatNumber() from mountain.js
// =====================================================

const BULB_WATT = 10;              // a common LED bulb
const BULB_MINUTES = 1;
const BULB_WH = BULB_WATT * BULB_MINUTES / 60;      // electricity for one bulb
const MAX_BULBS_DRAWN = 1200;      // the number is still right if there are more

// one bulb, 24 wide and 36 high
const BULB_GLASS = "M12 2A10 10 0 0 0 5 19.2Q7.6 21.8 8 25H16Q16.4 21.8 19 19.2A10 10 0 0 0 12 2Z";
const BULB_SOCKET = "M8 26.5H16V29H8ZM8 30H16V32H14.5L13.5 34H10.5L9.5 32H8Z";

function lightbulbs(energyWh) {
  let bulbs = energyWh / BULB_WH;
  let drawn = Math.min(Math.ceil(bulbs), MAX_BULBS_DRAWN);
  let perRow = drawn <= 60 ? 20 : drawn <= 150 ? 30 : drawn <= 400 ? 40 : 60;     // many bulbs = smaller bulbs
  let cell = 660 / perRow, scale = cell / 30, rowHeight = 40 * scale;
  let top = 68, height = top + Math.ceil(drawn / perRow) * rowHeight;

  let list = "";
  for (let i = 0; i < drawn; i++) {
    let x = (i % perRow) * cell, y = top + Math.floor(i / perRow) * rowHeight;
    let fill = bulbs - i >= 1 ? "#F5C400" : "url(#bulbPart)";     // the last bulb is only partly filled
    list += '<g transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ") scale(" + scale.toFixed(3) + ')">' +
      '<path class="glass" fill="' + fill + '" d="' + BULB_GLASS + '"/><path class="socket" d="' + BULB_SOCKET + '"/></g>';
  }
  let part = bulbs % 1;

  let number = formatNumber(bulbs), bulbWord = number === "1.0" ? "bulb" : "bulbs";
  let [amount, unit] = energyWh < 1000 ? [energyWh.toFixed(2), "Wh"] : [(energyWh / 1000).toFixed(2), "kWh"];
  let time = BULB_MINUTES === 1 ? "one minute" : BULB_MINUTES + " minutes";
  return '<div class="bulbs">' +
    '<svg viewBox="0 0 660 ' + height.toFixed(1) + '" role="img" aria-label="' + number + ' light ' + bulbWord + ' lit for ' + time + '">' +
      // hard edge between yellow and empty, from the bottom up
      '<linearGradient id="bulbPart" x1="0" y1="1" x2="0" y2="0"><stop offset="' + part + '" stop-color="#F5C400"/>' +
        '<stop offset="' + part + '" stop-color="#F5C400" stop-opacity="0"/></linearGradient>' +
      '<text class="value" x="0" y="34">' + amount + '<tspan class="unit"> ' + unit + '</tspan></text>' +
      '<text x="0" y="52">electricity you used</text>' +
      '<text class="value" x="660" y="34" text-anchor="end">' + number + '</text>' +
      '<text x="660" y="52" text-anchor="end">light ' + bulbWord + ' lit for ' + time + '</text>' +
      list +
    '</svg>' +
    '<p>With the electricity you used, you could light ' + number + ' LED ' + bulbWord + ' (' + BULB_WATT + ' watts each) for ' + time + '.' +
      (bulbs > MAX_BULBS_DRAWN ? ' Only ' + MAX_BULBS_DRAWN.toLocaleString("en-US") + ' are drawn.' : '') + '</p>' +
  '</div>';
}
