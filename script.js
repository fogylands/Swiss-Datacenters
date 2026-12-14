// =====================================================
// SEARCH OR AI?
// Given questions → choose Wikipedia or AI (Ollama)
// =====================================================


// ---------- 1. SETTINGS ----------
const OLLAMA_URL = "http://localhost:11434";
let MODEL = "";            // empty = first model from "ollama list", or e.g. "bonsai-2:2b"
const WIKI_LANG = "en";    // "de" for German Wikipedia

// the questions, from easy to hard
const QUESTIONS = [
  { level: "easy",   text: "What is the capital of Switzerland?", images:  ["q1"],
    answers: ["Zurich", "Bern", "Geneva"] },
  { level: "easy",   text: "How high is the Matterhorn?", images:  ["q2"],
    answers: ["3,970 m", "4,478 m", "4,810 m"] },
  { level: "easy",   text: "When was the Swiss supercomputing centre CSCS founded?", images:  ["q2"],
    answers: ["1971", "1991", "2011"] },
  { level: "medium", text: "Which lake cools the supercomputer in Lugano?", images:  ["q3"],
    answers: ["Lake Lugano", "Lake Maggiore", "Lake Geneva"] },
  { level: "medium", text: "How much electricity do Swiss data centres use?", images:  ["q4"],
    answers: ["about 0.5 % of Swiss electricity", "about 4 % of Swiss electricity", "about 20 % of Swiss electricity"] },
  { level: "medium", text: "What causes algae blooms in lakes?", images:  ["q5"],
    answers: ["Too many nutrients (phosphorus, nitrogen)", "Too much salt", "Too little sunlight"] },
  { level: "hard",   text: "Compare hydropower and nuclear power in Switzerland.", images:  ["q6"],
    answers: ["Hydro is the larger share", "Nuclear is the larger share", "They are exactly equal"] },
  { level: "hard",   text: "Write 100 words about why data centres need water.", images:  ["q7"],
    answers: ["For cooling", "For cleaning the servers", "For generating electricity on site"] }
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
const $ = (id) => document.getElementById(id);


// ---------- 4. QUESTIONS ----------
function showQuestion() {
  let q = QUESTIONS[index];
  $("progress").innerText = "QUESTION " + (index + 1) + " / " + QUESTIONS.length;
  $("level").innerText = q.level;
  $("level").className = "level " + q.level;
  $("question").innerText = q.text;
  $("choices").style.display = "block";
  $("chosen").innerText = "";
  $("nextButton").style.display = "none";
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";

  // the 3 possible answers: one button each, click to pick one
  $("answers").innerHTML = "";
  q.answers.forEach(function (answer) {
    let button = document.createElement("button");
    button.className = "answer";
    button.innerText = answer;
    button.onclick = function () {
      document.querySelectorAll("#answers .answer").forEach(b => b.classList.remove("picked"));
      button.classList.add("picked");
    };
    $("answers").appendChild(button);
  });

  document.querySelectorAll("#collage img").forEach(img => {
    img.classList.toggle("visible", Number(img.dataset.from) <= index +1);
  });
}

function finishQuestion(via, note) {
  let seconds = Math.round((Date.now() - start) / 100) / 10;
  log.push({ question: QUESTIONS[index].text, via: via, seconds: seconds });
  $("chosen").innerText = note + " · " + seconds + " s";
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
  $("chosen").innerText = "searching Wikipedia yourself…";
  $("wiki").style.display = "flex";
  $("wikiInput").value = "";                     // the user types the question
  $("wikiResults").innerHTML = '<p style="color:#54595D">Type the question (or your own search words) and press Enter.</p>';
  $("wikiResults").style.display = "block";
  $("wikiArticle").style.display = "none";
  $("foundButton").style.display = "inline-block";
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

$("foundButton").onclick = function () {
  $("foundButton").style.display = "none";
  wikiCount++;
  finishQuestion("Wikipedia", "found it yourself" + (currentArticle ? " (" + currentArticle + ")" : ""));
  currentArticle = "";
};


// ---------- 6. AI (small terminal window, bottom right) ----------
$("aiButton").onclick = function () {
  $("choices").style.display = "none";
  $("chosen").innerText = "search with AI…";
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
    addLine("meta", "answered by " + MODEL + " on this laptop · " + tokens + " tokens");
    aiCount++;
    finishQuestion("AI", "answered by AI");
  } catch (e) {
    answerBox.remove();
    addLine("error", "Could not reach the AI: " + e.message + "\nIs the Ollama app open?");
    $("aiInput").disabled = false;
    $("aiInput").focus();
    $("chosen").innerText = "type the question into the AI…";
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


// ---------- 7. THE BILL ----------
function showBill() {
  $("questionCard").style.display = "none";
  $("terminal").style.display = "none";
  $("wiki").style.display = "none";
  $("progress").innerText = "THE BILL";

  let wikiSeconds = log.filter(r => r.via === "Wikipedia").reduce((a, r) => a + r.seconds, 0);
  let rows = log.map((r, i) =>
    '<div class="row"><span>' + (i + 1) + ' ' + r.question + '</span><span>' + r.via + ' · ' + r.seconds + ' s</span></div>'
  ).join("");

  $("bill").innerHTML =
    "<h2>BACKSTAGE BILL</h2>" + rows +
    '<div class="row total"><span>AI answers</span><span>' + aiCount + " of " + log.length + "</span></div>" +
    '<div class="row"><span>Wikipedia searches</span><span>' + wikiCount + " · " + Math.round(wikiSeconds) + " s of your time</span></div>" +
    '<div class="row"><span>energy of AI answers (estimate)</span><span>' + (aiCount * WH_LOW).toFixed(1) + "–" + (aiCount * WH_HIGH).toFixed(1) + " Wh</span></div>" +
    '<div class="row"><span>water of AI answers (estimate)</span><span>' + (aiCount * ML_LOW).toFixed(1) + "–" + aiCount * ML_HIGH + " ml</span></div>" +
    "<p>AI estimates from published figures (Google, OpenAI, EPRI, Ren). Wikipedia searches are not priced: there is no published figure per search. This time, the AI ran on this laptop.</p>";
  $("bill").style.display = "block";
}


// ---------- 8. START ----------
showQuestion();
checkOllama();

async function checkOllama() {
  try {
    let data = await (await fetch(OLLAMA_URL + "/api/tags")).json();
    if (!MODEL) MODEL = data.models.length ? data.models[0].name : "";
    $("status").innerText = MODEL ? "AI model: " + MODEL : "no model installed";
    $("windowTitle").innerText = "you — LLM";
  } catch (e) {
    $("status").innerText = "Ollama not reachable";
    $("status").className = "error";
  }
}

