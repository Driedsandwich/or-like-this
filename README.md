# Or Like This

Same words, two valid builds.

Or Like This is a student hackathon project about writing precise instructions. It compares ways to arrange a circle, square, and triangle on a 3×3 board. Choose a numbered instruction to focus the comparison. Click the underlined phrase or its suggestion chip to tighten the wording. The board that no longer fits fades, and the status updates. Use **Undo** to restore the previous state or **Try another example** to cycle through four examples. The dropdown builder below the boards can add a sentence or replace the focused one.

The opening example has five visible sentences. With “next to,” two layouts satisfy all five sentences. Applying the solver’s suggested wording, “left of,” leaves one valid layout. The app stores edits for the current page session.

## Visual design

White and deep navy provide the main value contrast, cobalt marks actions and keyboard focus, and the pieces remain distinct in grayscale by shape.

## Run locally or deploy

From the output's `files/` directory, serve the static files with Python. The site uses ES modules. For a downloaded copy, use the local server to load them over HTTP if you started from a `file://` URL.

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000/](http://localhost:8000/) in your browser. For GitHub Pages, publish the contents of `files/` as the site root. The HTML, styles, scripts, and agent links use relative paths, including for a project site served under a repository path. The browser app has no dependencies to install and runs entirely from the static files.

## Tests and benchmark

Run both commands from `files/`.

```sh
node --test
node bench/run.js
```

The eight solver tests pass. The following values are reproduced by the benchmark.

Seed `20261208`. The same 200 ambiguous sets and focused sentences are used for both versions.

| Metric | v1 | v2 |
| --- | ---: | ---: |
| A. A focused piece moves | 100/200 (50.00%) | 186/200 (93.00%) |
| A. Mean number of other pieces moved | 0.720 | 0.200 |
| B. First suggestion reduces legal count | 200/200 (100.00%) | 200/200 (100.00%) |
| B. Applied suggestions that reduce legal count | 553/553 (100.00%) | 560/560 (100.00%) |
| B. Cases reaching one layout | 200/200 | 200/200 |
| B. Median steps to one layout | 3 | 3 |
| B. P90 steps to one layout | 4 | 4 |

The reduction rate measures simulated edits. Human acceptance is unknown. See [the full benchmark report](bench/RESULTS.md) for the methodology.

## Agent interface

The [agent guide](llms.txt) describes the vocabulary. The [JSON schema](api/solveLayout.json) defines the input and output for `solve_layout`. The [MCP folder](mcp/) links to the stdio implementation and its locked dependencies. The tool returns the full valid count, up to two layouts, an explanation, and a tightening suggestion when one is available.

To use the stdio server, run `npm ci --prefix mcp` from `files/`. Configure the MCP client to launch `node` with the absolute path to `mcp/server.js` as its argument. The website and the MCP tool use the same solver.

## Hackathon entry work

The existing solver, eight tests, benchmark, and agent interface were carried forward into the static submission. This build added the comparison interface, interactive wording edits, undo, example sets, a secondary dropdown builder, responsive styling, and browser captures.

### AI-tool credit

AI coding assistants were used for idea exploration, code generation, testing, and copy editing.

## Screenshots

The [opening screen](screenshots/01-first-screen.png) shows both boards. The [edited screen](screenshots/02-after-click.png) shows the rejected layout faded. The [mobile capture](screenshots/03-mobile.png) shows the opening and scrolled positions of a 360 CSS-pixel viewport side by side in a 1280×800 PNG. A [short walkthrough](screenshots/04-walkthrough.gif) shows the click and its result.

## Licence

[MIT](LICENSE).
