# Behind the Prompt

8 questions. For each one you choose: search Wikipedia yourself, or ask the AI
(Apertus 8B, running on this laptop with Ollama).
First a start card: people can explore the collage, then press "Start →".
For every question you pick Wikipedia or AI, find the answer there and then
type YOUR answer into the question card (Enter or ✓). In the AI window you can
ask as often as you like – every prompt counts on the bill.
The collage is always there, darkened to 40%. Hover over a piece → it lights up
to 100% and its info box appears. A timer counts how long you need for each
question and jumps back to 0 when it's answered. At the end: the bill, then the
whole picture ("Show all info").

## Start
1. Open the Ollama app.
2. Apertus must be installed once:
   `ollama run hf.co/jondale/Apertus-8B-Instruct-2509-GGUF:Q4_K_M`
3. Open this folder in VS Code → right click `index.html` → "Open with Live Server".

Test the layout: add `?all` to the address (e.g. `http://127.0.0.1:5500/index.html?all`)
→ all pieces at 100% + all info boxes at once.

## Files
- `index.html` – the page
- `style.css` – the look (black, white dots, red)
- `script.js` – questions, Wikipedia, AI, collage, bill
- `masks.js` – hover areas of the pieces (made from the pictures, don't edit)
- `img/pieces/` – the 8 collage pieces (transparent background):
  village, dam, pipe_lake (red), plant, powerlines, pipe_dc (grey), datacenter, you

## Change things (all in script.js)
- Questions: `QUESTIONS` (section 1)
- Darkness of the pieces: style.css → `.piece { filter: brightness(.22) }`
  (.22 = 22%, 1 = 100%)
- Info texts: `title` and `lines` in `PIECES`
- Position of a box: `box: [x, y]`, the dot it points to: `dot: [x, y]`
  (pixels on the collage, 2576 × 1399)

## Replace a picture
Export the piece at the same size as the collage (2576 × 1399 or bigger, same ratio),
with a transparent background, and save it as `img/pieces/<name>.webp`
(or .png – then change ".webp" in script.js, function buildCollage).
If the piece moves, the hover area (masks.js) must be made again.

## The concept in the code
- **Heat:** every AI prompt travels through the picture (the pieces flash one after
  another) and leaves the chain a bit brighter: data centre first, then pipes,
  power lines, power plant, dam. Wikipedia only makes the data centre flicker.
  Change it in script.js → `HEAT_CHAIN`, `DARK`, `RAMP`.
- **The bill:** 01 time vs resources (time saved with AI, what it cost, easy
  questions where a search was enough) · 02 at scale (all of Switzerland, and
  1 billion AI messages a day worldwide) · 03 this time (Apertus ran on the laptop).
