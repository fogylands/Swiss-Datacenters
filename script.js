// =====================================================
// SEARCH OR AI?
// Given questions → choose Wikipedia or AI (Apertus via Public AI)
// =====================================================


// ---------- 1. SETTINGS ----------
// address of your Cloudflare Worker (see worker/worker.js)
const AI_URL = "https://apertus-proxy.fogylands.workers.dev/";
const MODEL_LABEL = "Apertus 8B (Swiss AI)";
const WIKI_LANG = "en";    // "de" for German Wikipedia

// the questions, from easy to hard
const QUESTIONS = [
  { text: "What is the capital of Switzerland?", images:  ["q1"],
    answers: ["Zurich", "Bern", "Geneva"] },
  { text: "How high is the Matterhorn?", images:  ["q2"],
    answers: ["3,970 m", "4,478 m", "4,810 m"] },
  { text: "When was the Swiss supercomputing centre CSCS founded?", images:  ["q2"],
    answers: ["1971", "1991", "2011"] },
  {  text: "Which lake cools the supercomputer in Lugano?", images:  ["q3"],
    answers: ["Lake Lugano", "Lake Maggiore", "Lake Geneva"] },
  { text: "How much electricity do Swiss data centres use?", images:  ["q4"],
    answers: ["about 0.5 % of Swiss electricity", "about 4 % of Swiss electricity", "about 20 % of Swiss electricity"] },
  { text: "What causes algae blooms in lakes?", images:  ["q5"],
    answers: ["Too many nutrients (phosphorus, nitrogen)", "Too much salt", "Too little sunlight"] },
  { text: "Compare hydropower and nuclear power in Switzerland.", images:  ["q6"],
    answers: ["Hydro is the larger share", "Nuclear is the larger share", "They are exactly equal"] },
  { text: "Write 100 words about why data centres need water.", images:  ["q7"],
    answers: ["For cooling", "For cleaning the servers", "For generating electricity on site"] }
];

// published estimates per AI answer
// water + electricity estimates
const AI_ML_PER_SECOND   = 1;      // ml water per second Apertus is loading
const AI_WH_PER_SECOND   = 0.34;   // Wh electricity per second Apertus is loading
const WIKI_ML_PER_PAGE   = 0.5;    // ml water per Wikipedia page opened
const WIKI_WH_PER_PAGE   = 0.018;  // Wh electricity per Wikipedia page opened

function waterOf(r)  { return r.aiSeconds * AI_ML_PER_SECOND + r.wikiPages * WIKI_ML_PER_PAGE; }
function energyOf(r) { return r.aiSeconds * AI_WH_PER_SECOND + r.wikiPages * WIKI_WH_PER_PAGE; }


// ---------- 2. VARIABLES ----------
let index = 0;
let log = [];              // { question, answer, via, seconds, aiSeconds, wikiPages }
let start = 0;
let via = "own knowledge"; // changes to "Wikipedia" or "AI" when a tool is opened
let currentArticle = "";
let pickedAnswer = null;   // the selected answer, not submitted yet
let aiCount = 0, wikiCount = 0;
let aiSeconds = 0;         // this question: seconds Apertus was loading (all prompts together)
let wikiPages = 0;         // this question: Wikipedia articles opened
const $ = (id) => document.getElementById(id);


// ---------- 4. QUESTIONS ----------
function showQuestion() {
  let q = QUESTIONS[index];
  $("progress").innerText = "QUESTION " + (index + 1) + " / " + QUESTIONS.length;
  $("question").innerText = q.text;
  $("choices").style.display = "block";
  $("chosen").innerText = "";
  via = "own knowledge";
  start = Date.now();
  aiSeconds = 0;
  wikiPages = 0;
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";

  // the 3 possible answers: one button each, click = select (can still be changed)
  $("answers").innerHTML = "";
  pickedAnswer = null;
  $("submitButton").disabled = true;
  q.answers.forEach(function (answer) {
    let button = document.createElement("button");
    button.className = "answer";
    button.innerText = answer;
    button.onclick = function () {
      document.querySelectorAll(".answer.picked").forEach(b => b.classList.remove("picked"));
      button.classList.add("picked");
      pickedAnswer = answer;
      $("submitButton").disabled = false;
    };
    $("answers").appendChild(button);
  });

  let quizOn = $("quiz").classList.contains("visible");
  document.querySelectorAll("#collage img").forEach(img => {
    img.classList.toggle("visible",!quizOn || Number(img.dataset.from) <= index +1);
  });
}

// "Submit answer" was clicked: send the selected answer
$("submitButton").onclick = function () {
  if (pickedAnswer !== null) submitAnswer(pickedAnswer);
};

// write the answer down, then go to the next question
function submitAnswer(answer) {
  let seconds = Math.round((Date.now() - start) / 100) / 10;
  log.push({ question: QUESTIONS[index].text, answer: answer, via: via, seconds: seconds,
             aiSeconds: Math.round(aiSeconds * 10) / 10, wikiPages: wikiPages });
  if (via === "Wikipedia") wikiCount++;
  if (via === "AI") aiCount++;

  index++;
  if (index < QUESTIONS.length) showQuestion();
  else showBill();
}


// ---------- 5. WIKIPEDIA (small window, bottom right) ----------
const WIKI_API = "https://" + WIKI_LANG + ".wikipedia.org";

$("wikiButton").onclick = function () {
  $("choices").style.display = "none";
  $("chosen").innerText = "searching Wikipedia yourself…";
  via = "Wikipedia";
  $("wiki").style.display = "flex";
  $("wikiInput").value = "";                     // the user types the question
  $("wikiResults").innerHTML = '<p style="color:#54595D">Type the question (or your own search words) and press Enter.</p>';
  $("wikiResults").style.display = "block";
  $("wikiArticle").style.display = "none";

  start = Date.now();
  $("wikiInput").focus();
};

$("wikiGo").onclick = () => wikiTyped();
$("wikiInput").addEventListener("keydown", e => { if (e.key === "Enter") wikiTyped(); });
function wikiTyped() {
  let text = $("wikiInput").value.trim();
  if (text) searchWikipedia(text);
}

async function searchWikipedia(text) {
  $("wikiArticle").style.display = "none";
  $("wikiResults").style.display = "block";
  $("wikiResults").innerHTML = "<p>searching…</p>";
  try {
    let url = WIKI_API + "/w/api.php?action=query&list=search&format=json&origin=*&srlimit=8&srsearch=" + encodeURIComponent(text);
    let results = (await (await fetch(url)).json()).query.search;
    if (!results.length) { $("wikiResults").innerHTML = "<p>No articles found. Try other words.</p>"; return; }
    $("wikiResults").innerHTML = "";
    results.forEach(function (r) {
      let div = document.createElement("div");
      div.className = "result";
      div.innerHTML = "<b>" + r.title + "</b><p>" + r.snippet + "…</p>";
      div.onclick = () => openArticle(r.title);
      $("wikiResults").appendChild(div);
    });
  } catch (e) {
    $("wikiResults").innerHTML = '<p class="error">Wikipedia not reachable. Are you online?</p>';
  }
}

async function openArticle(title) {
  $("wikiResults").style.display = "none";
  $("wikiArticle").style.display = "block";
  $("wikiArticle").innerHTML = "<p>loading…</p>";
  try {
    // the whole article as simple HTML (text + headings, no links or images)
    let url = WIKI_API + "/w/api.php?action=query&prop=extracts&format=json&formatversion=2&redirects=1&origin=*&titles=" + encodeURIComponent(title);
    let page = (await (await fetch(url)).json()).query.pages[0];
    currentArticle = page.title;
    wikiPages++;
    $("wikiArticle").innerHTML =
      '<span class="back" id="backLink">← back to results</span>' +
      "<h2>" + page.title + "</h2>" + (page.extract || "<p>This article has no text.</p>");
    $("wikiArticle").scrollTop = 0;
    $("backLink").onclick = function () {
      $("wikiArticle").style.display = "none";
      $("wikiResults").style.display = "block";
    };
  } catch (e) {
    $("wikiArticle").innerHTML = '<p class="error">Could not load the article.</p>';
  }
}

// ---------- 6. AI (small terminal window, bottom right) ----------
$("aiButton").onclick = function () {
  $("choices").style.display = "none";
  $("chosen").innerText = "search with AI…";
  via = "AI";
  $("terminal").style.display = "flex";
  $("aiInput").disabled = false;
  $("aiInput").value = "";
  $("aiInput").focus();
  start = Date.now();
};

$("aiInput").addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    let q = $("aiInput").value.trim();
    if (q) askAI(q);
  }
});

async function askAI(q) {
  $("aiInput").value = "";
  $("aiInput").disabled = true;
  $("chosen").innerText = "the AI is working…";
  addLine("q", q);
  let answerBox = addLine("answerText", "");
  answerBox.innerHTML = '<span class="cursor">&nbsp;</span>';
  let answer = "", tokens = 0;
  let aiStart = Date.now(), askedAt = index;   // stopwatch for this prompt

  try {
    let res = await fetch(AI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q })
    });
    if (!res.ok) throw new Error(await res.text());

    // the answer arrives in small pieces, each line looks like:  data: {...}
    let reader = res.body.getReader(), decoder = new TextDecoder(), buffer = "";
    while (true) {
      let { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let lines = buffer.split("\n");
      buffer = lines.pop();
      for (let line of lines) {
        if (!line.startsWith("data:")) continue;
        let data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        let part = JSON.parse(data);
        if (part.error) throw new Error(part.error.message || part.error);
        let piece = part.choices && part.choices[0] && part.choices[0].delta.content;
        if (piece) answer += piece;
        if (part.usage) tokens = part.usage.completion_tokens || 0;
        answerBox.innerHTML = formatText(answer) + '<span class="cursor">&nbsp;</span>';
        scrollDown();
      }
    }
    answerBox.innerHTML = formatText(answer);
    let loading = (Date.now() - aiStart) / 1000;
    if (askedAt === index) aiSeconds += loading;   // only if still on the same question
    addLine("meta", "answered by " + MODEL_LABEL + " via Public AI · " + loading.toFixed(1) + " s" + (tokens ? " · " + tokens + " tokens" : ""));
    if (askedAt === index) $("chosen").innerText = "pick an answer, or ask the AI again";
  } catch (e) {
    answerBox.remove();
    addLine("error", "Could not reach the AI: " + e.message);
    if (askedAt === index) $("chosen").innerText = "type the question into the AI…";
  }

  // unlock the input again, so more questions can be asked
  if (askedAt === index) {
    $("aiInput").disabled = false;
    $("aiInput").focus();
  }
}

function addLine(className, text) {
  let div = document.createElement("div");
  div.className = className;
  div.innerText = text || "";
  $("log").appendChild(div);
  scrollDown();
  return div;
}
function scrollDown() { $("log").scrollTop = $("log").scrollHeight; }
function formatText(text) {
  let safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return safe.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}


// ---------- 7. THE BILL ----------
function showBill() {
  $("questionCard").style.display = "none";
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";
  $("search-tool-section").style.display = "none";
  $("progress").innerText = "THE BILL";

  // ---- the numbers ----
  let aiSec = log.reduce((a, r) => a + r.aiSeconds, 0);
  let pages = log.reduce((a, r) => a + r.wikiPages, 0);
  let aiWater  = aiSec * AI_ML_PER_SECOND, wikiWater  = pages * WIKI_ML_PER_PAGE;
  let aiEnergy = aiSec * AI_WH_PER_SECOND, wikiEnergy = pages * WIKI_WH_PER_PAGE;
  let water = aiWater + wikiWater, energy = aiEnergy + wikiEnergy;

  const GLASS_ML = 250;                      // water dial counts in glasses
  const LED_WH = 10;                         // power dial counts in hours of a 10 W LED bulb

  // the dials grow with the amount used: 1, 2, 5, 10, 20, 50, 100 … glasses / hours
  function dialSteps(amount) {
    let power = 1;
    while (true) {
      for (let step of [1, 2, 5]) if (step * power >= amount) return step * power;
      power *= 10;
    }
  }
  let glasses = dialSteps(water / GLASS_ML), ledHours = dialSteps(energy / LED_WH);

  // big amounts in litres and kWh: [number, unit]
  function waterText(ml) { return ml < 1000 ? [ml.toFixed(1), "ml"] : [(ml / 1000).toFixed(2), "l"]; }
  function energyText(wh) { return wh < 1000 ? [wh.toFixed(2), "Wh"] : [(wh / 1000).toFixed(2), "kWh"]; }

  // ---- 1. two dials (like a cardboard volvelle) ----
  function dial(value, max, [number, unit], caption, maxLabel, aiVal, wikiVal) {
    const cx = 150, cy = 150;
    const pt = (r, a) => (cx + r * Math.cos(a * Math.PI / 180)).toFixed(1) + " " + (cy + r * Math.sin(a * Math.PI / 180)).toFixed(1);
    const ring = (r1, r2, a0, a1) =>
      "M" + pt(r2, a0) + " A" + r2 + " " + r2 + " 0 " + (a1 - a0 > 180 ? 1 : 0) + " 1 " + pt(r2, a1) +
      " L" + pt(r1, a1) + " A" + r1 + " " + r1 + " 0 " + (a1 - a0 > 180 ? 1 : 0) + " 0 " + pt(r1, a0) + " Z";
    let frac = Math.min(value / max, 1);
    let aVal = 180 + 180 * frac;               // 180° = left end, 360° = right end

    let ticks = "";
    for (let i = 0; i <= 40; i++) {
      let a = 180 + i * 4.5, long = i % 10 === 0, mid = i % 5 === 0;
      ticks += '<path d="M' + pt(112, a) + " L" + pt(long ? 126 : mid ? 122 : 118, a) + '" stroke="#1A1A1A" stroke-width="' + (long ? 1.6 : 1) + '"/>';
    }
    let total = aiVal + wikiVal;
    let aiPct = total ? Math.round(aiVal / total * 100) : 0;

    return '<svg viewBox="0 0 300 252" class="dial" role="img" aria-label="' + number + ' ' + unit + ' ' + caption + '">' +
      '<path d="' + ring(108, 146, 180, 360) + '" fill="#F2EEE3"/>' +                          // cream scale
      (frac > 0 ? '<path d="' + ring(130, 146, 180, aVal) + '" fill="#F5C400"/>' : "") +   // yellow = how much
      ticks +
      '<path d="M' + pt(150, aVal - 3) + " L" + pt(150, aVal + 3) + " L" + pt(136, aVal) + ' Z" fill="#1A1A1A"/>' + // pointer
      '<text x="' + (cx - 127) + '" y="' + (cy + 18) + '" class="scale" text-anchor="middle">0</text>' +
      '<text x="' + (cx + 146) + '" y="' + (cy + 18) + '" class="scale" text-anchor="end">' + maxLabel[0] +
        '<tspan x="' + (cx + 146) + '" dy="13">' + maxLabel[1] + '</tspan></text>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="98" fill="#A9CBE6"/>' +                        // blue disc
      '<text x="' + cx + '" y="' + (cy - 30) + '" class="value" text-anchor="middle">' + number +
        '<tspan class="unit"> ' + unit + '</tspan></text>' +
      '<text x="' + cx + '" y="' + (cy - 10) + '" class="caption" text-anchor="middle">' + caption + '</text>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="7" fill="#fff" stroke="#8a8a8a" stroke-width="3"/>' + // pivot
      '<circle cx="' + (cx - 34) + '" cy="' + (cy + 42) + '" r="7" fill="#1A1A1A"/>' +
      '<text x="' + (cx - 22) + '" y="' + (cy + 46) + '" class="share">' + aiPct + ' %</text>' +
      '<circle cx="' + (cx - 34) + '" cy="' + (cy + 64) + '" r="7" fill="#257de0"/>' +
      '<text x="' + (cx - 22) + '" y="' + (cy + 68) + '" class="share">' + (total ? 100 - aiPct : 0) + ' %</text>' +
    '</svg>';
  }
  let dials =
    '<div class="dials">' +
      dial(water,  glasses * GLASS_ML, waterText(water), "water", [glasses, glasses === 1 ? "glass" : "glasses"], aiWater, wikiWater) +
      dial(energy, ledHours * LED_WH, energyText(energy), "electricity", [ledHours + " h", "LED lamp"], aiEnergy, wikiEnergy) +
    '</div>';

  // ---- 2. mirrored columns: water up, electricity down ----
  let maxWater  = Math.max(...log.map(waterOf), 0.0001);
  let maxEnergy = Math.max(...log.map(energyOf), 0.0001);
  function stack(aiVal, wikiVal, max) {
    return (aiVal   > 0 ? '<div class="seg ai"   style="height:' + (aiVal   / max * 100) + '%"></div>' : "") +
           (wikiVal > 0 ? '<div class="seg wiki" style="height:' + (wikiVal / max * 100) + '%"></div>' : "");
  }
  let mark = { "AI": '<i class="ai"></i>', "Wikipedia": '<i class="wiki"></i>' };
  let cols = log.map(function (r, i) {
    let w = waterOf(r), e = energyOf(r);
    let tip = (i + 1) + ". " + r.question + " · " + r.seconds + " s" +
      (r.aiSeconds ? " · Apertus loading " + r.aiSeconds + " s" : "") +
      (r.wikiPages ? " · " + r.wikiPages + " Wikipedia page" + (r.wikiPages === 1 ? "" : "s") : "");
    return '<div class="col" data-tip="' + tip.replace(/"/g, "&quot;") + '">' +
      '<div class="num">' + w.toFixed(1) + '</div>' +
      '<div class="field up">'   + stack(r.aiSeconds * AI_ML_PER_SECOND, r.wikiPages * WIKI_ML_PER_PAGE, maxWater) + '</div>' +
      '<div class="field down">' + stack(r.aiSeconds * AI_WH_PER_SECOND, r.wikiPages * WIKI_WH_PER_PAGE, maxEnergy) + '</div>' +
      '<div class="num">' + e.toFixed(2) + '</div>' +
      '<div class="qlabel">' + (mark[r.via] || '<i class="own"></i>') + (i + 1) + '</div>' +
    '</div>';
  }).join("");
  let columns =
    '<div class="mirror">' +
      '<div class="side"><span>water ml</span><span>power Wh</span></div>' +
      '<div class="cols">' + cols + '</div>' +
    '</div>';

  let legend =
    '<div class="legend">' +
      '<span><i class="ai"></i>Apertus</span>' +
      '<span><i class="wiki"></i>Wikipedia</span>' +
      '<span><i class="own"></i>own knowledge</span>' +
    '</div>';

  $("bill").innerHTML =
    "<h2>Backstage Bill</h2>" + dials + legend + columns + bikeMap(energy) +
    '<p class="foot">Apertus ' + AI_ML_PER_SECOND + ' ml + ' + AI_WH_PER_SECOND + ' Wh / second &nbsp;·&nbsp; Wikipedia ' +
    WIKI_ML_PER_PAGE + ' ml + ' + WIKI_WH_PER_PAGE + ' Wh / page &nbsp;·&nbsp; e-bike ' +
    EBIKE_WH_PER_KM + ' Wh / km</p>' +
    '<div id="billTip"></div>';
  $("bill").style.display = "block";

  // hover: details of the question under the mouse
  $("bill").onmousemove = function (e) {
    let el = e.target.closest("[data-tip]");
    let tipBox = $("billTip");
    if (!el) { tipBox.style.display = "none"; return; }
    let box = $("bill").getBoundingClientRect();
    tipBox.innerText = el.dataset.tip;
    tipBox.style.display = "block";
    tipBox.style.left = Math.min(e.clientX - box.left + 12, box.width - 280) + "px";
    tipBox.style.top  = (e.clientY - box.top + $("bill").scrollTop + 12) + "px";
  };
  $("bill").onmouseleave = () => $("billTip").style.display = "none";
}


// ---------- 7b. INFO BOX (click an opaque part of a collage image) ----------
// Each image is copied once into a hidden canvas, so we can read the
// transparency (alpha) of the pixel under the mouse.
const pixelCanvas = new Map();
function canvasOf(img) {
  if (!pixelCanvas.has(img)) {
    let c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0);
    pixelCanvas.set(img, c);
  }
  return pixelCanvas.get(img);
}

// which visible image has a non-transparent pixel at (x, y)? topmost first
function imageAt(x, y) {
  let imgs = [...document.querySelectorAll("#collage img.visible")].reverse();
  for (let img of imgs) {
    let r = img.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom || !img.naturalWidth) continue;
    let px = Math.floor((x - r.left) / r.width * img.naturalWidth);
    let py = Math.floor((y - r.top) / r.height * img.naturalHeight);
    try {
      let alpha = canvasOf(img).getContext("2d").getImageData(px, py, 1, 1).data[3];
      if (alpha > 20) return img;            // 0 = fully transparent, 255 = solid
    } catch (e) {
      return img;                            // file:// pages can't read pixels: accept the whole box
    }
  }
  return null;
}

// only when the mouse is on the background, not on the quiz, buttons, windows …
function onBackground(target) {
  return target === document.body || target === document.documentElement || target.id === "collage";
}

function closeInfo() { $("infoBox").classList.remove("open"); }
$("infoClose").onclick = closeInfo;
document.addEventListener("keydown", e => { if (e.key === "Escape") closeInfo(); });

document.addEventListener("click", function (e) {
  if ($("infoBox").contains(e.target)) return;
  let img = onBackground(e.target) ? imageAt(e.clientX, e.clientY) : null;
  if (!img) { closeInfo(); return; }
  $("infoTitle").innerText = img.dataset.title || "";
  $("infoText").innerText = img.dataset.info || "";
  $("infoBox").classList.add("open");
});

// hand cursor only over opaque parts
document.addEventListener("mousemove", function (e) {
  let hit = onBackground(e.target) && imageAt(e.clientX, e.clientY);
  document.body.style.cursor = hit ? "pointer" : "";
});


// ---------- 8. START ----------
$("startQuizBtn").onclick = function () {
  $("startQuizBtn").classList.add("hidden");
  $("quiz").classList.add("visible");
  showQuestion();   // re-sort the images: now only those for question 1
}
showQuestion();
$("windowTitle").innerText = "AI · Apertus 8B";
