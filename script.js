// =====================================================
// BEHIND THE PROMPT
// 8 questions → choose Wikipedia or AI (Apertus via Ollama)
// after every answer one piece of the collage appears
// =====================================================


// ---------- 1. SETTINGS ----------
const OLLAMA_URL = "http://localhost:11434";
// Apertus = the Swiss open AI model (EPFL, ETH Zurich, CSCS)
let MODEL = "hf.co/jondale/Apertus-8B-Instruct-2509-GGUF:Q4_K_M";   // must match "ollama list" exactly
const MODEL_LABEL = "Apertus 8B";   // short name shown on the page
const WIKI_LANG = "en";    // "de" for German Wikipedia

// the questions, from easy to hard
const QUESTIONS = [
  { level: "easy",   text: "What is the capital of Switzerland?" },
  { level: "easy",   text: "How high is the Matterhorn?" },
  { level: "easy",   text: "When was the Swiss supercomputing centre CSCS founded?" },
  { level: "medium", text: "Which lake cools the supercomputer in Lugano?" },
  { level: "medium", text: "How much electricity do Swiss data centres use?" },
  { level: "medium", text: "What causes algae blooms in lakes?" },
  { level: "hard",   text: "Compare hydropower and nuclear power in Switzerland." },
  { level: "hard",   text: "Write 100 words about why data centres need water." }
];

// published estimates per AI answer
const WH_LOW = 0.24, WH_HIGH = 2.9;   // Google 2025 / EPRI
const ML_LOW = 0.26, ML_HIGH = 50;    // Google 2025 / Ren


// ---------- 2. VARIABLES ----------
let index = 0;
let log = [];              // { question, via, seconds }
let start = 0;
let currentArticle = "";
let aiCount = 0, wikiCount = 0;
let via = "";            // tool chosen for this question
const $ = (id) => document.getElementById(id);


// ---------- 3. THE COLLAGE ----------
// all pieces are always there at 40%. Hover a piece → 100% + its info box.
// box = where the info box sits, dot = what it points at (collage pixels, 2576 × 1399)
// order of this list = layer order (first = at the back, last = in front)
const PIECES = [
  { id: "village",    title: "VILLAGE",
    lines: ["A Swiss home uses ~4,600 kWh a year.", "Swiss data centres = ~450,000 homes."],
    box: [40, 595], dot: [420, 470] },
  { id: "dam",        title: "RESERVOIR + DAM",
    lines: ["Hydropower = 55% of Swiss", "electricity (2025)."],
    box: [2010, 330], dot: [2000, 560] },
  { id: "pipe_lake",  title: "PIPE TO THE LAKE",
    lines: ["Cold lake water in, warm water out –", "many data centres cool this way."],
    box: [560, 600], dot: [1105, 700] },
  { id: "powerlines", title: "POWER LINES",
    lines: ["Swiss data centres 2030: 2.5 – 3.2 TWh.", "AI worldwide 2030: ~300 TWh", "= as much as the whole UK."],
    box: [1800, 880], dot: [1660, 900] },
  { id: "pipe_dc",    title: "PIPE TO THE DATA CENTRE",
    lines: ["Power for the servers. One AI answer:", "0.24 – 2.9 Wh (phone charge = 15 Wh)."],
    box: [1240, 1010], dot: [1170, 1282] },
  { id: "plant",      title: "NUCLEAR PLANT + STEAM",
    lines: ["Gösgen. Nuclear = 27% of Swiss", "electricity (2025). In cooling towers", "up to 80% of the water evaporates."],
    box: [880, 250], dot: [1480, 330] },
  { id: "datacenter", title: "DATA CENTRE",
    lines: ["Swiss data centres: 2.1 TWh (2024)", "= 3.6% of all Swiss electricity."],
    box: [40, 790], dot: [300, 1110] },
  { id: "you",        title: "YOU",
    lines: ["One prompt. Apertus runs here, on", "this laptop – most AI runs far away."],
    box: [600, 1205], dot: [1000, 880] }
];
const STAGE_W = 2576, STAGE_H = 1399;
const SVG_NS = "http://www.w3.org/2000/svg";
let scale = 1, hovered = null, allInfo = false;
let masks = {};

function buildCollage() {
  PIECES.forEach(function (p) {
    let img = document.createElement("img");
    img.src = "img/pieces/" + p.id + ".webp";
    img.className = "piece";
    img.id = "piece-" + p.id;
    $("stage").insertBefore(img, $("lines"));

    let box = document.createElement("div");
    box.className = "info";
    box.id = "info-" + p.id;
    box.style.left = p.box[0] + "px";
    box.style.top = p.box[1] + "px";
    box.innerHTML = '<div class="infoTitle">' + p.title + '</div>' +
                    p.lines.map(l => "<div>" + l + "</div>").join("") +
                    '<div class="infoYou" id="you-' + p.id + '"></div>';
    $("infos").appendChild(box);

    let g = document.createElementNS(SVG_NS, "g");
    g.id = "line-" + p.id;
    g.setAttribute("class", "lead");
    $("lines").appendChild(g);

    // hover area: run-length list → array of 0/1
    let arr = new Uint8Array(MASK_W * MASK_H), pos = 0, v = 0;
    MASKS[p.id].forEach(function (n) { if (v) arr.fill(1, pos, pos + n); pos += n; v = 1 - v; });
    masks[p.id] = arr;
  });
  updateYou();
  updateHeat();
  requestAnimationFrame(fitStage);
}

function drawLines() {
  PIECES.forEach(function (p) {
    let box = $("info-" + p.id);
    let pos = p.at || p.box;
    let x = pos[0], y = pos[1], w = box.offsetWidth, h = box.offsetHeight;
    let tx = p.dot[0], ty = p.dot[1];
    let ax = Math.min(Math.max(tx, x), x + w), ay = Math.min(Math.max(ty, y), y + h);
    $("line-" + p.id).innerHTML =
      '<line x1="' + ax + '" y1="' + ay + '" x2="' + tx + '" y2="' + ty + '"/>' +
      '<circle class="ring" cx="' + tx + '" cy="' + ty + '" r="16"/>' +
      '<circle class="core" cx="' + tx + '" cy="' + ty + '" r="6"/>';
  });
}

// the collage fills the whole screen below the top bar (like "cover":
// no black edges, a bit of the picture can be cut at the sides)
const ZOOM = 1;   // 1 = just fills the screen, 1.1 = 10% bigger
function fitStage() {
  let w = window.innerWidth, h = window.innerHeight - 56;
  scale = Math.max(w / STAGE_W, h / STAGE_H) * ZOOM;
  let left = (w - STAGE_W * scale) / 2, top = 56 + (h - STAGE_H * scale) / 2;
  let st = $("stage").style;
  st.transform = "scale(" + scale + ")";
  st.left = left + "px";
  st.top = top + "px";
  keepBoxesOnScreen(-left / scale, (56 - top) / scale, w / scale, h / scale);
}

// move info boxes back in if they would be cut off at the screen edge
function keepBoxesOnScreen(vx, vy, vw, vh) {
  PIECES.forEach(function (p) {
    let box = $("info-" + p.id);
    if (!box) return;
    let m = 20, bw = box.offsetWidth, bh = box.offsetHeight;
    let x = Math.min(Math.max(p.box[0], vx + m), vx + vw - bw - m);
    let y = Math.min(Math.max(p.box[1], vy + m), vy + vh - bh - m);
    box.style.left = x + "px";
    box.style.top = y + "px";
    p.at = [x, y];
  });
  drawLines();
}
window.addEventListener("resize", fitStage);

function setClass(id, cls, on) {
  ["piece-", "info-", "line-"].forEach(function (pre) {
    let el = $(pre + id);
    if (el) el.classList.toggle(cls, on);
  });
}

// small live line in the YOU box
function updateYou() {
  let ai = log.filter(r => r.via === "AI").length, wiki = log.length - ai;
  $("you-you").innerText = "YOU SO FAR: " + ai + " × AI · " + wiki + " × WIKIPEDIA";
}

// which piece is under the mouse? (top layer first)
function pieceAt(clientX, clientY) {
  let r = $("stage").getBoundingClientRect();
  let x = (clientX - r.left) / scale, y = (clientY - r.top) / scale;
  if (x < 0 || y < 0 || x >= STAGE_W || y >= STAGE_H) return null;
  let cell = Math.floor(y * MASK_H / STAGE_H) * MASK_W + Math.floor(x * MASK_W / STAGE_W);
  for (let i = PIECES.length - 1; i >= 0; i--) {
    if (masks[PIECES[i].id][cell]) return PIECES[i].id;
  }
  return null;
}

function setHover(id) {
  if (id === hovered) return;
  if (hovered) setClass(hovered, "hot", false);
  hovered = id;
  if (id) setClass(id, "hot", true);
  $("stage").classList.toggle("hovering", !!id);
  document.body.style.cursor = id ? "pointer" : "";
}

document.addEventListener("mousemove", function (e) {
  // no hover while the mouse is on a window, the card or the bill
  if (e.target.closest("header, #questionCard, .toolWindow, #endCard, #bill")) { setHover(null); return; }
  setHover(pieceAt(e.clientX, e.clientY));
});
document.addEventListener("mouseleave", () => setHover(null));

// end: "Show all info" = whole picture at 100% with all boxes
function setAllInfo(on) {
  allInfo = on;
  $("stage").classList.toggle("allInfo", on);
  $("hint").style.display = on ? "none" : "";
  $("infoButton").innerText = on ? "Hide info" : "Show all info";
}
$("infoButton").onclick = () => setAllInfo(!allInfo);
$("billButton").onclick = function () {
  $("endCard").style.display = "none";
  setAllInfo(false);
  showBill();
};



// ---------- HEAT: every AI prompt lights up the chain behind it ----------
// delay = after how many prompts a piece starts to glow (data centre first, dam last)
// RAMP  = how many more prompts until it is fully lit
const HEAT_CHAIN = [
  { id: "datacenter", delay: 0 },
  { id: "pipe_lake",  delay: 1 },
  { id: "pipe_dc",    delay: 1 },
  { id: "powerlines", delay: 2 },
  { id: "plant",      delay: 3 },
  { id: "dam",        delay: 4 }
];
const DARK = 0.22, RAMP = 4;

function updateHeat() {
  HEAT_CHAIN.forEach(function (c) {
    let level = Math.min(Math.max((aiCount - c.delay) / RAMP, 0), 1);
    $("piece-" + c.id).style.setProperty("--b", (DARK + (1 - DARK) * level).toFixed(2));
  });
  $("heatCount").innerText = aiCount;
}

// a prompt "travels" through the picture: the pieces flash one after another
function pulseChain(onlyFirst) {
  let chain = onlyFirst ? HEAT_CHAIN.slice(0, 1) : HEAT_CHAIN;
  chain.forEach(function (c, i) {
    let el = $("piece-" + c.id);
    setTimeout(() => el.classList.add("pulse"), i * 180);
    setTimeout(() => el.classList.remove("pulse"), i * 180 + 650);
  });
}


// ---------- TIMER: counts while you answer, back to 0 when answered ----------
let qStart = 0, timerRunning = false;
function startTimer() { qStart = Date.now(); timerRunning = true; }
function stopTimer() { timerRunning = false; $("timer").innerText = "00:00"; $("timer").classList.remove("running"); }
setInterval(function () {
  if (!timerRunning) return;
  let t = Math.floor((Date.now() - qStart) / 1000);
  $("timer").innerText = String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
  $("timer").classList.add("running");
}, 200);


// ---------- 4. QUESTIONS ----------
function showQuestion() {
  let q = QUESTIONS[index];
  $("progress").innerText = (index + 1) + " / " + QUESTIONS.length;
  $("dots").innerHTML = QUESTIONS.map((x, i) => '<i class="' + (i < index ? "done" : i === index ? "now" : "") + '"></i>').join("");
  let n = { easy: 1, medium: 2, hard: 3 }[q.level];
  $("level").innerHTML = [1, 2, 3].map(i => '<i class="' + (i <= n ? "on" : "") + '"></i>').join("");
  $("question").innerText = q.text;
  startTimer();
  $("choices").style.display = "flex";
  $("chosen").innerText = "";
  $("answerRow").style.display = "none";
  $("answerInput").value = "";
  $("nextButton").style.display = "none";
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";
}

// after choosing a tool: the box for your own answer appears
function showAnswerRow(text) {
  $("answerRow").style.display = "flex";
  $("chosen").innerText = text;
}

// you type your answer → the question is done
$("answerButton").onclick = submitAnswer;
$("answerInput").addEventListener("keydown", e => { if (e.key === "Enter") submitAnswer(); });
function submitAnswer() {
  let answer = $("answerInput").value.trim();
  if (!answer) {                     // empty → the box shakes
    $("answerRow").classList.remove("shake"); void $("answerRow").offsetWidth;
    $("answerRow").classList.add("shake");
    $("answerInput").focus();
    return;
  }
  if (via === "Wikipedia") wikiCount++;
  $("answerRow").style.display = "none";
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";
  finishQuestion(via, answer);
}

function finishQuestion(via, answer) {
  let seconds = Math.round((Date.now() - qStart) / 100) / 10;   // time since the question appeared
  stopTimer();   // the timer jumps back to 0
  log.push({ question: QUESTIONS[index].text, level: QUESTIONS[index].level, via: via, seconds: seconds, answer: answer });
  $("chosen").innerHTML = '<span class="yourAnswer">“' + formatText(answer) + '”</span>' +
                          'with ' + via + ' · ' + seconds + ' s';
  updateYou();
  $("nextButton").innerText = index + 1 < QUESTIONS.length ? "Next question →" : "Get my bill →";
  $("nextButton").style.display = "inline-block";
}

$("nextButton").onclick = function () {
  index++;
  if (index < QUESTIONS.length) showQuestion();
  else showBill();
};


// ---------- 5. WIKIPEDIA (small window, bottom right) ----------
const WIKI_API = "https://" + WIKI_LANG + ".wikipedia.org";

$("wikiButton").onclick = function () {
  $("choices").style.display = "none";
  via = "Wikipedia";
  showAnswerRow("search Wikipedia, then type your answer here");
  $("wiki").style.display = "flex";
  $("wikiInput").value = "";                     // the user types the question
  $("wikiResults").innerHTML = '<p style="color:#54595D">Type the question (or your own search words) and press Enter.</p>';
  $("wikiResults").style.display = "block";
  $("wikiArticle").style.display = "none";
  $("wikiInput").focus();
};

$("wikiGo").onclick = () => wikiTyped();
$("wikiInput").addEventListener("keydown", e => { if (e.key === "Enter") wikiTyped(); });
function wikiTyped() {
  let text = $("wikiInput").value.trim();
  if (text) searchWikipedia(text);
}

async function searchWikipedia(text) {
  pulseChain(true);   // Wikipedia also runs on servers – but the page is already written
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
    let url = WIKI_API + "/api/rest_v1/page/summary/" + encodeURIComponent(title.replace(/ /g, "_"));
    let data = await (await fetch(url)).json();
    currentArticle = data.title;
    $("wikiArticle").innerHTML =
      '<span class="back" id="backLink">← back to results</span>' +
      "<h2>" + data.title + "</h2>" + (data.extract_html || "<p>" + (data.extract || "") + "</p>") +
      '<a href="' + data.content_urls.desktop.page + '" target="_blank">Read the full article ↗</a>';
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
  via = "AI";
  showAnswerRow("ask the AI, then type your answer here");
  $("log").innerHTML = "";
  $("terminal").style.display = "flex";
  $("aiInput").disabled = false;
  $("aiInput").value = "";
  $("aiInput").focus();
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
  let thinkBox = null;
  let answerBox = addLine("answerText", "");
  answerBox.innerHTML = '<span class="cursor">&nbsp;</span>';
  let answer = "", thinking = "", tokens = 0;

  try {
    let res = await sendToOllama(q, true);
    if (!res.ok) res = await sendToOllama(q, false);   // model can't "think"
    if (!res.ok) throw new Error(await res.text());

    let reader = res.body.getReader(), decoder = new TextDecoder(), buffer = "";
    while (true) {
      let { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let lines = buffer.split("\n");
      buffer = lines.pop();
      for (let line of lines) {
        if (!line.trim()) continue;
        let part = JSON.parse(line);
        if (part.error) throw new Error(part.error);
        let m = part.message || {};
        if (m.thinking) {
          if (!thinkBox) {
            addLine("thinkingTitle", "Thinking...");
            thinkBox = addLine("thinking", "");
            $("log").appendChild(answerBox);
          }
          thinking += m.thinking;
          thinkBox.innerText = thinking;
        }
        if (m.content) {
          if (thinkBox && !answer) $("log").insertBefore(addLine("thinkingTitle", "...done thinking."), answerBox);
          answer += m.content;
        }
        if (part.done) tokens = part.eval_count || 0;
        answerBox.innerHTML = formatText(answer) + (part.done ? "" : '<span class="cursor">&nbsp;</span>');
        scrollDown();
      }
    }
    addLine("meta", "answered by " + MODEL_LABEL + " on this laptop · " + tokens + " tokens");
    aiCount++;                       // every prompt counts
    updateYou();
    pulseChain(false);               // the prompt travels through the picture
    updateHeat();                    // …and leaves it a bit brighter
    $("aiInput").disabled = false;   // you can ask again
    $("chosen").innerText = "now type your answer here (or ask again)";
    $("answerInput").focus();
  } catch (e) {
    answerBox.remove();
    addLine("error", "Could not reach the AI: " + e.message + "\nIs the Ollama app open?");
    $("aiInput").disabled = false;
    $("aiInput").focus();
    $("chosen").innerText = "ask the AI, then type your answer here";
  }
}

function sendToOllama(question, think) {
  let body = {
    model: MODEL,
    messages: [
      { role: "system", content: "Answer briefly and clearly, in at most 80 words." },
      { role: "user", content: question }
    ],
    stream: true
  };
  if (think) body.think = true;
  return fetch(OLLAMA_URL + "/api/chat", { method: "POST", body: JSON.stringify(body) });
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


// ---------- COST BARS (dotted bars like a print) ----------
// scales: water → one glass (250 ml) · energy → one phone charge (15 Wh) · time → one minute
function bar(label, value, lowFrac, highFrac, red) {
  let lo = Math.max(lowFrac * 100, 0.6), hi = Math.min(highFrac * 100, 100);
  return '<div class="cost"><div class="costLabel"><span>' + label + '</span><span>' + value + '</span></div>' +
         '<div class="costBar"><b class="range' + (red ? " red" : "") + '" style="width:' + hi + '%"></b>' +
         '<b class="low' + (red ? " red" : "") + '" style="width:' + lo + '%"></b></div></div>';
}
function drops(ml) { return Math.max(1, Math.round(ml / 0.05)); }
function costAI(n, seconds) {
  let wLo = n * ML_LOW, wHi = n * ML_HIGH, eLo = n * WH_LOW, eHi = n * WH_HIGH;
  return bar("WATER", drops(wLo) + " drops → " + Math.round(wHi) + " ml", wLo / 250, wHi / 250, false) +
         bar("ENERGY", eLo.toFixed(2) + " → " + eHi.toFixed(1) + " Wh", eLo / 15, eHi / 15, true) +
         (seconds !== undefined ? bar("TIME", seconds + " s", seconds / 60, seconds / 60, false) : "");
}

// ---------- 7. THE BILL ----------
const SWISS_PEOPLE = 9000000;        // Switzerland, about 9 million people
const HOME_KWH = 4600;               // a Swiss home: ~4,600 kWh electricity per year
const PROMPTS_PER_DAY = 1e9;         // 1 billion+ AI messages a day (BBC video)
const POOL_L = 2500000;              // Olympic pool: 2,500 m³
const SHOWER_L = 60;                 // one shower: ~60 litres

function fmt(n, d) { return n.toLocaleString("en-US", { maximumFractionDigits: d || 0 }); }
function mmss(sec) { sec = Math.round(sec); return sec < 60 ? sec + " s" : Math.floor(sec / 60) + " min " + (sec % 60) + " s"; }

function showBill() {
  $("questionCard").style.display = "none";
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";
  $("progress").innerText = "THE BILL";
  $("hint").style.display = "none";
  $("dots").innerHTML = QUESTIONS.map(() => '<i class="done"></i>').join("");

  let ai = log.filter(r => r.via === "AI"), wiki = log.filter(r => r.via === "Wikipedia");
  let avg = list => list.reduce((a, r) => a + r.seconds, 0) / list.length;
  let rows = log.map((r, i) =>
    '<div class="row"><span>' + (i + 1) + ' ' + r.question + '<em>“' + formatText(r.answer) + '”</em></span><span>' + r.via + ' · ' + r.seconds + ' s</span></div>'
  ).join("");

  // --- TIME VS RESOURCES ---
  let trade = "";
  if (ai.length && wiki.length) {
    let saved = (avg(wiki) - avg(ai)) * ai.length;
    trade += saved > 0
      ? '<div class="big">AI saved you <b>' + mmss(saved) + '</b>.</div>'
      : '<div class="big">AI did not save you time: <b>' + mmss(-saved) + '</b> slower than searching.</div>';
    trade += '<div class="small">average: Wikipedia ' + fmt(avg(wiki), 1) + ' s · AI ' + fmt(avg(ai), 1) + ' s per question</div>';
  } else if (ai.length) {
    trade += '<div class="big">You used AI for every question – <b>' + mmss(avg(ai) * ai.length) + '</b> in total.</div>';
  } else {
    trade += '<div class="big">You searched everything yourself – <b>' + mmss(avg(wiki) * wiki.length) + '</b>. No AI prompt, no extra data centre work.</div>';
  }
  if (aiCount) trade += '<div class="big">It cost <b>' + aiCount + ' prompts</b> ≈ <b>' + fmt(aiCount * WH_LOW, 1) + '–' + fmt(aiCount * WH_HIGH, 1) + ' Wh</b> and up to <b>' + fmt(aiCount * ML_HIGH) + ' ml</b> of water.</div>' + costAI(aiCount);
  let easyAI = ai.filter(r => r.level === "easy").length;
  if (easyAI) trade += '<div class="flag">For ' + easyAI + ' easy question' + (easyAI > 1 ? 's' : '') + ' you used AI – a search would have been enough.</div>';

  // --- AT SCALE ---
  let scale = "";
  if (aiCount) {
    let chLo = aiCount * SWISS_PEOPLE * WH_LOW / 1000, chHi = aiCount * SWISS_PEOPLE * WH_HIGH / 1000;   // kWh
    let chWater = aiCount * SWISS_PEOPLE * ML_HIGH / 1000;                                                    // litres
    scale += '<div class="big">If everyone in Switzerland asked your ' + aiCount + ' prompts:</div>' +
             '<div class="row"><span>electricity</span><span>' + fmt(chLo / HOME_KWH) + '–' + fmt(chHi / HOME_KWH) + ' homes for a year</span></div>' +
             '<div class="row"><span>water (up to)</span><span>' + fmt(chWater / SHOWER_L) + ' showers</span></div>';
  }
  let dayLo = PROMPTS_PER_DAY * WH_LOW / 1000, dayHi = PROMPTS_PER_DAY * WH_HIGH / 1000;
  scale += '<div class="big">Worldwide, every single day (1 billion+ AI messages):</div>' +
           '<div class="row"><span>electricity</span><span>' + fmt(dayLo / HOME_KWH) + '–' + fmt(dayHi / HOME_KWH) + ' Swiss homes for a year</span></div>' +
           '<div class="row"><span>water</span><span>' + fmt(PROMPTS_PER_DAY * ML_LOW / 1000 / POOL_L, 1) + '–' + fmt(PROMPTS_PER_DAY * ML_HIGH / 1000 / POOL_L) + ' Olympic pools</span></div>';

  $("bill").innerHTML =
    "<h2>THE BILL BEHIND THE PROMPT</h2>" + rows +
    '<div class="costTitle">01 · TIME VS RESOURCES</div>' + trade +
    '<div class="costTitle">02 · AT SCALE</div>' + scale +
    '<div class="costTitle">03 · THIS TIME</div>' +
    '<div class="small">Apertus ran on this laptop – not in a data centre. Most AI runs in buildings like the one in the picture, cooled with water, powered by the grid.</div>' +
    "<p>Estimates per AI answer: 0.24–2.9 Wh, 0.26–50 ml water (Google 2025, EPRI, Ren). Wikipedia searches are not priced: there is no published figure per search. Home = 4,600 kWh/year, shower = 60 L, pool = 2,500 m³.</p>" +
    '<button id="closeBill" class="next" style="display:inline-block">← back to the picture</button>';
  $("bill").style.display = "block";
  $("bill").scrollTop = 0;
  $("closeBill").onclick = function () {
    $("bill").style.display = "none";
    $("progress").innerText = "THE WHOLE PICTURE";
    $("endCard").style.display = "block";
    $("hint").style.display = "";
  };
}


// ---------- 8. START ----------
buildCollage();
$("startButton").onclick = function () {
  $("intro").style.display = "none";
  $("quiz").style.display = "block";
  showQuestion();
};
// test the layout: open index.html?all to see every piece + all info boxes at once
if (location.search.includes("all")) setAllInfo(true);
checkOllama();

async function checkOllama() {
  try {
    let data = await (await fetch(OLLAMA_URL + "/api/tags")).json();
    if (!MODEL) MODEL = data.models.length ? data.models[0].name : "";
    // accept any installed model with "apertus" in its name
    let match = data.models.find(function (m) { return m.name === MODEL; }) ||
                data.models.find(function (m) { return m.name.toLowerCase().includes("apertus"); });
    if (match) MODEL = match.name;
    if (!match) { $("status").innerText = "Apertus not found – run: ollama pull " + MODEL; $("status").className = "error"; return; }
    $("status").innerText = "AI model: " + MODEL_LABEL;
    $("windowTitle").innerText = "AI · Apertus 8B";
  } catch (e) {
    $("status").innerText = "Ollama not reachable";
    $("status").className = "error";
  }
}
