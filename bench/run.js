import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import {
  ALL_CONSTRAINTS,
  PIECES,
  applySuggestion,
  enumerate,
  mentionedPieces,
  solveLayout,
} from "../core/layout.js";

const seed = 20261208;
const caseCount = 200;
let state = seed;

function randomIndex(length) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return Math.floor((state / 2 ** 32) * length);
}

function generateCases() {
  const allLayouts = enumerate([]);
  const satisfiedBy = ALL_CONSTRAINTS.map((constraint) => new Set(enumerate([constraint])));
  const cases = [];
  const seen = new Set();
  while (cases.length < caseCount) {
    const size = 2 + (cases.length % 3);
    const witness = allLayouts[randomIndex(allLayouts.length)];
    const options = ALL_CONSTRAINTS.filter((_, index) => satisfiedBy[index].has(witness));
    const constraints = [];
    for (let i = 0; i < size; i++) {
      constraints.push(options.splice(randomIndex(options.length), 1)[0]);
    }
    const key = constraints.map((constraint) => JSON.stringify(constraint)).sort().join("|");
    if (seen.has(key) || enumerate(constraints).length < 2) continue;
    seen.add(key);
    cases.push({ constraints, focusIndex: randomIndex(size) });
  }
  return cases;
}

function measure(cases, version) {
  let focusedDifferenceCount = 0;
  let otherMoves = 0;
  let firstDropCount = 0;
  let suggestionsApplied = 0;
  let suggestionsThatDroppedCount = 0;
  const stepsToUnique = [];
  for (let { constraints, focusIndex } of cases) {
    let result = solveLayout(constraints, focusIndex, version);
    const [first, second] = result.layouts;
    const named = mentionedPieces(constraints[focusIndex]);
    focusedDifferenceCount += Number(named.some((piece) => first[piece] !== second[piece]));
    otherMoves += PIECES.filter((piece) => !named.includes(piece) && first[piece] !== second[piece]).length;

    let steps = 0;
    while (result.legalCount > 1 && result.suggestion) {
      const { suggestion, legalCount } = result;
      constraints = applySuggestion(constraints, suggestion);
      focusIndex = suggestion.index;
      result = solveLayout(constraints, focusIndex, version);
      assert.equal(result.legalCount, suggestion.legalCount);
      assert.ok(result.legalCount > 0 && result.legalCount < legalCount);
      suggestionsApplied++;
      suggestionsThatDroppedCount += Number(result.legalCount < legalCount);
      if (steps === 0 && result.legalCount < legalCount) firstDropCount++;
      steps++;
    }
    if (result.legalCount === 1) stepsToUnique.push(steps);
  }
  stepsToUnique.sort((a, b) => a - b);
  const resolved = stepsToUnique.length;
  const median = resolved
    ? (stepsToUnique[Math.floor((resolved - 1) / 2)] + stepsToUnique[Math.floor(resolved / 2)]) / 2
    : null;
  return {
    focusedDifferenceCount,
    focusedDifferenceShare: focusedDifferenceCount / cases.length,
    meanOtherPiecesMoved: otherMoves / cases.length,
    firstDropCount,
    firstDropShare: firstDropCount / cases.length,
    suggestionsApplied,
    suggestionsThatDroppedCount,
    suggestionDropShare: suggestionsApplied ? suggestionsThatDroppedCount / suggestionsApplied : null,
    resolved,
    unresolved: cases.length - resolved,
    medianStepsToUnique: median,
    p90StepsToUnique: resolved ? stepsToUnique[Math.ceil(resolved * 0.9) - 1] : null,
  };
}

const cases = generateCases();
const v1 = measure(cases, "v1");
const v2 = measure(cases, "v2");
const report = {
  seed,
  caseCount,
  casesByConstraintCount: Object.fromEntries([2, 3, 4].map((size) =>
    [size, cases.filter(({ constraints }) => constraints.length === size).length],
  )),
  v1,
  v2,
};

const percent = (share) => share === null ? "n/a" : `${(share * 100).toFixed(2)}%`;
const countShare = (count, total, share) => `${count}/${total} (${percent(share)})`;
const rows = [
  ["A. A focused piece moves", (r) => countShare(r.focusedDifferenceCount, caseCount, r.focusedDifferenceShare)],
  ["A. Mean number of other pieces moved", (r) => r.meanOtherPiecesMoved.toFixed(3)],
  ["B. First suggestion reduces legal count", (r) => countShare(r.firstDropCount, caseCount, r.firstDropShare)],
  ["B. Applied suggestions that reduce legal count", (r) =>
    countShare(r.suggestionsThatDroppedCount, r.suggestionsApplied, r.suggestionDropShare)],
  ["B. Cases reaching one layout", (r) => `${r.resolved}/${caseCount}`],
  ["B. Median steps to one layout", (r) => r.medianStepsToUnique ?? "n/a"],
  ["B. P90 steps to one layout", (r) => r.p90StepsToUnique ?? "n/a"],
];
const markdown = [
  "# Benchmark results",
  "",
  `Seed \`${seed}\`. The same ${caseCount} ambiguous sets and focused sentences are used for both versions.`,
  "",
  "| Metric | v1 | v2 |",
  "| --- | ---: | ---: |",
  ...rows.map(([label, format]) => `| ${label} | ${format(v1)} | ${format(v2)} |`),
  "",
  "Reproduce from the `files/` directory.",
  "",
  "```sh",
  "node bench/run.js",
  "```",
  "",
  "The generator samples sentences satisfied by a seeded witness layout. It discards repeated sets",
  "and cases with fewer than two legal layouts, then selects a focus uniformly from each set.",
  "The simulated writer applies one suggestion at a time and focuses the added or replaced sentence.",
  "Steps are summarized among resolved cases using the usual median and the nearest-rank P90.",
  "Each suggestion is required to retain a shown layout and eliminate the other. The reduction",
  "rate measures simulated edits. Human acceptance is unknown.",
  "",
].join("\n");

writeFileSync(new URL("RESULTS_v1_v2.json", import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(new URL("RESULTS.md", import.meta.url), markdown);
process.stdout.write(markdown);
