# Or Like This

**Same words, two valid builds.**

Live demo: https://driedsandwich.github.io/or-like-this/

When you write placement instructions for someone else (craft-class steps, a board-game setup, a lab bench layout), the words can allow more than one result. The reader follows every sentence and still builds something you did not mean. Or Like This shows you that second result before anyone builds it.

## The one interaction

The demo uses three pieces (circle, square, triangle) on a 3×3 board and a small set of sentences such as “Put the triangle next to the square.”

1. Pick one of the numbered sentences. It appears large, with its loose word underlined.
2. Two boards appear side by side: **“You meant…”** and **“…or like this?”**. Both obey every sentence, but they differ in the piece your sentence talks about.
3. Click the underlined word, or the button under it that offers a tighter word (for example “next to → left of”). The sentence is rewritten, the board that no longer fits fades out, and the counter shows how many layouts are still possible.
4. When the counter reads **1 valid layout — unambiguous**, the instructions can only be built one way.

The opening example has five sentences on screen and nothing hidden. With “next to”, exactly two layouts obey all five; after the suggested “left of”, exactly one does. **Undo** steps back, **Try another example** cycles through four examples, and the sentence builder below the boards lets you add a sentence or replace the selected one. Edits are not saved after you close the page.

## How it works

Plain JavaScript in the browser: no server, no network, and no AI model at runtime. The solver lists all 504 ways to place the three pieces in different cells and keeps the ones that obey every sentence. From those it picks the pair that best shows why the selected sentence is loose, and it proposes a tighter word from the same vocabulary.

## Built, tested, improved

The first version (v1) showed the first two valid layouts it found. That often moved pieces the selected sentence was not about, so the difference was hard to see. The second version (v2) picks the pair in which the piece named by the selected sentence moves and as few other pieces as possible move.

Both versions were measured on the same 200 machine-generated loose instruction sets (fixed random seed `20261208`, so anyone gets the same sets).

| Measure | v1 | v2 |
| --- | ---: | ---: |
| The piece named by the selected sentence moves between the two boards | 100/200 (50.00%) | 186/200 (93.00%) |
| Average number of *other* pieces that move (lower is clearer) | 0.720 | 0.200 |
| The first suggested word reduces the number of valid layouts | 200/200 (100.00%) | 200/200 (100.00%) |
| Every applied suggestion reduces the number of valid layouts | 553/553 (100.00%) | 560/560 (100.00%) |
| Following the suggestions reaches exactly one layout | 200/200 | 200/200 |
| Suggestions needed to reach one layout: median / 90th percentile | 3 / 4 | 3 / 4 |

(In the fourth row, 553 and 560 are the total number of suggestions applied across the 200 sets.) These numbers come from simulated edits. The effect on real people writing instructions has not been measured yet; a small study with people writing real instructions is the next step.

Reproduce from the repository root:

```sh
node --test        # 8 solver tests
node bench/run.js  # prints the table above; method in bench/RESULTS.md
```

## For AI agents

The same solver is available to agents that write instructions and want to check them for more than one valid layout:

- [llms.txt](llms.txt): the sentence vocabulary and how to call the solver.
- [api/solveLayout.json](api/solveLayout.json): JSON Schema for the input (sentences, selected index) and output (number of valid layouts, up to two example layouts, an explanation, and a tighter-word suggestion).
- [mcp/](mcp/): a Model Context Protocol server over stdio with one tool, `solve_layout`. Install with `npm ci --prefix mcp`, then add a server entry to your MCP client's configuration whose command is `node` and whose argument is the absolute path to `mcp/server.js`.

## Run locally

The site uses ES modules, so serve it over HTTP instead of opening the file directly:

```sh
python3 -m http.server 8000   # from the repository root
```

Then open http://localhost:8000/. Nothing needs to be installed for the website.

## Design notes

White and deep navy carry the main contrast; one cobalt accent marks everything you can click and the keyboard focus. The pieces differ by shape, so they stay distinct in greyscale and for colour-blind viewers. The page works with the keyboard (Tab to the sentence, Enter on the suggestion), respects reduced-motion settings, and fits a 360-pixel-wide phone.

## Built during the event

Solo entry by one student. Everything in this repository was made during the event (December 2026), with AI agents doing most of the generation under the entrant's account:

- **Idea exploration:** Claude (Anthropic), GPT-6.2 via Codex (OpenAI), Gemini 4 (Google) and Grok 4.7 (xAI) proposed ideas; the ideas were scored blind and this one was chosen.
- **Code generation and testing:** Codex (OpenAI, GPT-6.2) wrote the solver, tests, benchmark, web page and MCP server; Claude Code (Anthropic) checked the results, re-ran the tests and benchmark, and fixed the opening example so that every rule is visible on screen.
- **Design:** screen mock-ups were generated with an image model through Codex and chosen by a blind first-look test; the screenshots in this repository are real captures of the page.
- **Copy editing:** the README and submission text were drafted with ChatGPT (OpenAI) and Claude (Anthropic) and reviewed by several AI models (OpenAI, DeepSeek, Alibaba Qwen, Anthropic).

No AI model runs inside the tool. The website uses no third-party code, images, fonts or data. The separate MCP server for AI agents depends on the open-source MCP TypeScript SDK, installed from npm.

## Screenshots

- [Opening screen](screenshots/01-first-screen.png): two valid layouts.
- [After the click](screenshots/02-after-click.png): one layout left; the other is faded.
- [Phone width](screenshots/03-mobile.png): the same page at 360 pixels wide.
- [Walkthrough (4 s)](screenshots/04-walkthrough.gif): the click and its result.

## Licence

[MIT](LICENSE)
