// =====================================================
// SEARCH OR AI?
// Given questions → choose Wikipedia or AI (Apertus via Public AI)
// =====================================================


// ---------- 1. SETTINGS ----------
// address of your Cloudflare Worker (see worker/worker.js)
const AI_URL = "https://apertus-proxy.fogylands.workers.dev/";
const MODEL_LABEL = "Apertus 8B (Swiss AI)";
const WIKI_LANG = "de";    // "en" for English Wikipedia

// the questions are in questions.js: 8 topics, the quiz picks this many from each one by chance
const QUESTIONS_PER_TOPIC = 1;
const QUESTIONS = TOPICS.flatMap(function (topic, i) {
  let pool = [...topic.questions], picked = [];
  while (pool.length && picked.length < QUESTIONS_PER_TOPIC) {
    let q = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    picked.push({ ...q, topic: i + 1 });       // topic number 1–8, also decides which images show
  }
  return picked;
});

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
let log = [];              // { question, answer, rightAnswer, via, seconds, aiSeconds, wikiPages }
let start = 0;
let quizStart = Date.now(); // when "Start Quiz" was clicked, for the length of the whole quiz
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
  articleHistory = [];
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";

  // the possible answers: one button each, click = select (can still be changed)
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
    img.classList.toggle("visible",!quizOn || Number(img.dataset.from) <= q.topic);
  });
}

// "Submit answer" was clicked: send the selected answer
$("submitButton").onclick = function () {
  if (pickedAnswer !== null) submitAnswer(pickedAnswer);
};

// write the answer down, then go to the next question
function submitAnswer(answer) {
  let seconds = Math.round((Date.now() - start) / 100) / 10;
  let q = QUESTIONS[index];
  log.push({ question: q.text, answer: answer, rightAnswer: q.answers[q.correct], via: via, seconds: seconds,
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
  articleHistory = [];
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

let articleHistory = [];      // articles opened one after the other, for the back link

// load an article and show it; the links inside it open the next article
async function openArticle(title, anchor) {
  $("wikiResults").style.display = "none";
  $("wikiArticle").style.display = "block";
  $("wikiArticle").innerHTML = "<p>loading…</p>";
  let askedAt = index;                           // which question was this for?
  try {
    let url = WIKI_API + "/w/api.php?action=parse&prop=text&format=json&formatversion=2&redirects=1" +
      "&disableeditsection=1&disabletoc=1&origin=*&page=" + encodeURIComponent(title);
    let page = (await (await fetch(url)).json()).parse;
    if (askedAt !== index) return;               // already at the next question
    wikiPages++;
    articleHistory.push({ title: page.title, html: cleanArticle(page.text) });
    showArticle();
    if (anchor) scrollToAnchor(anchor);
  } catch (e) {
    if (askedAt !== index) return;
    $("wikiArticle").innerHTML = '<span class="back" id="backLink">← back</span><p class="error">Could not load the article.</p>';
    $("backLink").onclick = () => articleHistory.length ? showArticle() : showResults();
  }
}

// keep text, headings, lists and links; remove images, tables and footnotes
function cleanArticle(html) {
  let doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("style, script, link, img, figure, table, audio, video, sup.reference, " +
    ".reflist, .references, .navbox, .infobox, .sidebar, .thumb, .gallery, .metadata, .noprint, .mw-empty-elt").forEach(el => el.remove());
  return doc.body.innerHTML;
}

// show the newest article in the history
function showArticle() {
  let article = articleHistory[articleHistory.length - 1];
  let before = articleHistory[articleHistory.length - 2];
  currentArticle = article.title;
  $("wikiArticle").innerHTML = '<span class="back" id="backLink"></span><h2></h2><div id="wikiText">' + article.html + "</div>";
  $("backLink").innerText = "← back to " + (before ? before.title : "results");
  $("wikiArticle").querySelector("h2").innerText = article.title;
  $("wikiArticle").scrollTop = 0;
  $("backLink").onclick = function () {
    articleHistory.pop();                        // going back costs nothing, the article is still here
    if (articleHistory.length) showArticle(); else showResults();
  };
}

function showResults() {
  $("wikiArticle").style.display = "none";
  $("wikiResults").style.display = "block";
}

function scrollToAnchor(id) {
  let target = [...$("wikiArticle").querySelectorAll("[id]")].find(el => el.id === id);
  if (target) target.scrollIntoView({ block: "start" });
}

// a link in the article was clicked
$("wikiArticle").addEventListener("click", function (e) {
  let link = e.target.closest("a[href]");
  if (!link) return;
  e.preventDefault();
  let href = link.getAttribute("href");
  if (href.startsWith("#")) { scrollToAnchor(decodeURIComponent(href.slice(1))); return; }   // same article

  let url = new URL(href, WIKI_API);
  let title = url.pathname.startsWith("/wiki/") ? decodeURIComponent(url.pathname.slice(6)) : "";
  let special = /^(File|Help|Special|Category|Wikipedia|Template|Portal|Talk|Datei|Hilfe|Spezial|Kategorie|Vorlage):/i.test(title);
  if (url.origin === WIKI_API && title && !special) openArticle(title, decodeURIComponent(url.hash.slice(1)));
  else if (!link.classList.contains("new")) window.open(url.href, "_blank", "noopener");      // other websites: new tab
});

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
  let water  = aiSec * AI_ML_PER_SECOND + pages * WIKI_ML_PER_PAGE;
  let energy = aiSec * AI_WH_PER_SECOND + pages * WIKI_WH_PER_PAGE;

  // ---- 1. mountain with streams (see mountain.js) ----
  let quizSeconds = (Date.now() - quizStart) / 1000;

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
    let right = r.answer === r.rightAnswer;
    let tip = (i + 1) + ". " + r.question + "\n" +
      (right ? "✓ " + r.answer : "✕ " + r.answer + "\nRight answer: " + r.rightAnswer) + "\n" + r.seconds + " s" +
      (r.aiSeconds ? " · Apertus loading " + r.aiSeconds + " s" : "") +
      (r.wikiPages ? " · " + r.wikiPages + " Wikipedia page" + (r.wikiPages === 1 ? "" : "s") : "");
    return '<div class="col" data-tip="' + tip.replace(/"/g, "&quot;") + '">' +
      '<div class="num">' + w.toFixed(1) + '</div>' +
      '<div class="field up">'   + stack(r.aiSeconds * AI_ML_PER_SECOND, r.wikiPages * WIKI_ML_PER_PAGE, maxWater) + '</div>' +
      '<div class="field down">' + stack(r.aiSeconds * AI_WH_PER_SECOND, r.wikiPages * WIKI_WH_PER_PAGE, maxEnergy) + '</div>' +
      '<div class="num">' + e.toFixed(2) + '</div>' +
      '<div class="qlabel">' + (mark[r.via] || '<i class="own"></i>') + (i + 1) + '</div>' +
      '<div class="cross">' + (right ? "" : '<svg viewBox="0 0 10 10" role="img" aria-label="wrong"><path d="M1 1 9 9M9 1 1 9"/></svg>') + '</div>' +
    '</div>';
  }).join("");
  let columns =
    '<div class="mirror">' +
      '<div class="side"><span>water ml</span><span>power Wh</span></div>' +
      '<div class="cols">' + cols + '</div>' +
    '</div>';

  let rightCount = log.filter(r => r.answer === r.rightAnswer).length;
  let legend =
    '<div class="legend">' +
      '<span><i class="ai"></i>Apertus</span>' +
      '<span><i class="wiki"></i>Wikipedia</span>' +
      '<span><i class="own"></i>own knowledge</span>' +
      '<span class="score">' + rightCount + ' of ' + log.length + ' right</span>' +
    '</div>';

  $("bill").innerHTML =
    '<button id="billClose" aria-label="Close the bill">×</button>' +
    "<h2>Used Ressources</h2>" + mountain(water, quizSeconds) + lightbulbs(energy) + legend + columns + bikeMap(energy) +
    '<p class="foot">Apertus ' + AI_ML_PER_SECOND + ' ml + ' + AI_WH_PER_SECOND + ' Wh / second &nbsp;·&nbsp; Wikipedia ' +
    WIKI_ML_PER_PAGE + ' ml + ' + WIKI_WH_PER_PAGE + ' Wh / page<br>Per person and km: ' +
    VEHICLES.map(v => v.name.toLowerCase() + " " + v.whPerKm + " Wh").join(" &nbsp;·&nbsp; ") + '</p>' +
    '<div id="billTip"></div>';
  $("bill").style.display = "block";

  // close: the bill disappears, the whole collage can be explored
  $("billClose").onclick = function () {
    $("bill").style.display = "none";
    $("progress").innerText = "";
  };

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

// the clicked image turns red (see #collage img.selected in style.css)
function selectImage(img) {
  document.querySelectorAll("#collage img.selected").forEach(i => i.classList.remove("selected"));
  if (img) img.classList.add("selected");
}

function closeInfo() {
  $("infoBox").classList.remove("open");
  selectImage(null);
}
$("infoClose").onclick = closeInfo;
document.addEventListener("keydown", e => { if (e.key === "Escape") closeInfo(); });

document.addEventListener("click", function (e) {
  if ($("infoBox").contains(e.target)) return;
  let img = onBackground(e.target) ? imageAt(e.clientX, e.clientY) : null;
  if (!img) { closeInfo(); return; }
  $("infoTitle").innerText = img.dataset.title || "";
  $("infoText").innerText = img.dataset.info || "";
  $("infoBox").classList.add("open");
  selectImage(img);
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
  quizStart = Date.now();
  showQuestion();   // re-sort the images: now only those for question 1
}
showQuestion();
$("windowTitle").innerText = "AI · Apertus 8B";
