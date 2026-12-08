# Search or AI? – given questions, Wikipedia vs. Ollama

## Before you start
1. Open the Ollama app (llama icon in the menu bar).
2. `ollama list` in the Terminal shows your model.
3. Internet for Wikipedia.

## Open the website
1. Open this folder in Visual Studio Code.
2. Right-click `index.html` → **Open with Live Server**.
3. Top right shows "AI model: …" → Ollama is connected.

## How it works
- Top left: the question (8 questions: easy → medium → hard).
- Choose **Search Wikipedia** or **Ask AI**.
- Only the chosen tool appears, as a small window bottom right:
  - **AI** → terminal window. The user **types the question** after `>>>` and presses Enter. The answer streams in live (thinking in grey).
  - **Wikipedia** → Wikipedia window. The user **types the question** (or own search words) and presses Enter → results → article → **I found it ✓**.
- The time counts from the moment the tool is chosen (typing included).
- After question 8: **Get my bill**.

## Change things (top of script.js)
- Questions + levels: `QUESTIONS`
- German Wikipedia: `WIKI_LANG = "de"`
- A specific model: `MODEL = "bonsai-2:2b"`

## If it says "Ollama not reachable"
- Open the Ollama app, open the site with Live Server.
- Still blocked? Quit Ollama, then: `OLLAMA_ORIGINS="*" ollama serve`

## Numbers on the bill
- AI per answer: 0.24–2.9 Wh, 0.26–50 ml (Google 2025, EPRI, Ren)
- Wikipedia: not priced (no published figure per search) → your time is shown.
