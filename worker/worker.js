// =====================================================
// Cloudflare Worker: the "in-between server"
// The website talks to this Worker, the Worker talks to Public AI.
// The API key lives only here (as a secret), never on GitHub.
// =====================================================

const API_URL = "https://api.publicai.co/v1/chat/completions";
const MODEL = "swiss-ai/apertus-8b-instruct";

// only these websites may use the Worker (so strangers can't spend your credit)
const ALLOWED = [
  "https://fogylands.github.io",
  "http://localhost:5500",      // VS Code Live Server
  "http://127.0.0.1:5500"
];

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    // the browser asks "may I?" first
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST" || !ALLOWED.includes(origin)) {
      return new Response("Not allowed", { status: 403, headers: cors });
    }

    // the website only sends the question; the Worker decides model + limits
    const { question } = await request.json();
    if (!question || question.length > 1000) {
      return new Response("Bad question", { status: 400, headers: cors });
    }

    const answer = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + env.PublicAi_Key,
        "User-Agent": "SwissDatacenters/1.0"
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: "Answer briefly and clearly, in at most 80 words." },
          { role: "user", content: question }
        ],
        max_tokens: 300,
        stream: true
      })
    });

    // pass the streamed answer straight through to the website
    return new Response(answer.body, {
      status: answer.status,
      headers: { ...cors, "Content-Type": "text/event-stream" }
    });
  }
};
