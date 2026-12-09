import {
  BOARD_SIZE,
  PIECES,
  VOCABULARY,
  applySuggestion,
  enumerate,
  sentenceFor,
  solveLayout,
} from "./core/layout.js";

const guidedExample = {
  // 12/10 X1925s: every rule is a visible sentence (no hidden starting rules), so "2 valid layouts" comes from what the reader sees.
  sentences: [
    { subject: "circle", relation: "in_row", value: 0 },
    { subject: "triangle", relation: "next_to", object: "square" },
    { subject: "circle", relation: "in_column", value: 0 },
    { subject: "square", relation: "in_center" },
    { subject: "triangle", relation: "in_row", value: 1 },
  ],
};

const examples = [
  guidedExample,
  {
    sentences: [
      { subject: "square", relation: "in_center" },
      { subject: "triangle", relation: "same_row", object: "square" },
      { subject: "circle", relation: "above", object: "square" },
    ],
  },
  {
    sentences: [
      { subject: "square", relation: "in_center" },
      { subject: "circle", relation: "same_column", object: "square" },
      { subject: "triangle", relation: "right_of", object: "square" },
    ],
  },
  {
    sentences: [
      { subject: "circle", relation: "in_center" },
      { subject: "square", relation: "diagonal_to", object: "circle" },
      { subject: "triangle", relation: "above", object: "circle" },
    ],
  },
];

const indices = Array.from({ length: BOARD_SIZE }, (_, index) => index);
const indexLabels = { in_row: ["top", "middle", "bottom"], in_column: ["left", "middle", "right"] };
const vocabulary = new Map(VOCABULARY.map((entry) => [entry.relation, entry]));

const form = document.querySelector("#sentence-form");
const subject = document.querySelector("#subject");
const relation = document.querySelector("#relation");
const argument = document.querySelector("#argument");
const argumentField = document.querySelector("#argument-field");
const argumentName = document.querySelector("#argument-name");
const replace = document.querySelector("#replace-sentence");
const sentences = document.querySelector("#sentences");
const sentencePanel = document.querySelector("#sentence-panel");
const firstClick = document.querySelector("#first-click");
const focusedSentence = document.querySelector("#focused-sentence");
const sentenceBefore = document.querySelector("#sentence-before");
const sentenceWord = document.querySelector("#sentence-word");
const sentenceAfter = document.querySelector("#sentence-after");
const suggestionRow = document.querySelector("#suggestion-row");
const apply = document.querySelector("#apply-suggestion");
const appliedEdit = document.querySelector("#applied-edit");
const compareRemaining = document.querySelector("#compare-remaining");
const nextExample = document.querySelector("#next-example");
const undo = document.querySelector("#undo");
const layoutStatus = document.querySelector("#layout-status");
const legalCount = document.querySelector("#legal-count");
const announcement = document.querySelector("#comparison-announcement");
const boards = document.querySelector("#boards");
const cards = [...boards.children];
const emptyBoards = document.querySelector("#empty-boards");

let exampleIndex = 0;
let constraints = examples[0].sentences;
let focusIndex = 1;
let edit = null;
let comparison;
const history = [];

function wording(constraint) {
  const { label, kind } = vocabulary.get(constraint.relation);
  const before = `Put the ${constraint.subject} `;
  if (kind === "indexed") {
    const axis = constraint.relation === "in_row" ? "row" : "column";
    const position = indexLabels[constraint.relation][constraint.value];
    return { before, phrase: `in the ${position} ${axis}`, after: "." };
  }
  return { before, phrase: label, after: sentenceFor(constraint).slice(before.length + label.length) };
}

function displaySentence(constraint) {
  const { before, phrase, after } = wording(constraint);
  return before + phrase + after;
}

function activeRelationKind() {
  return vocabulary.get(relation.value).kind;
}

function updateArgument(preferredValue = argument.value) {
  const kind = activeRelationKind();
  argumentField.hidden = kind === "unary";
  argument.disabled = kind === "unary";
  if (kind === "unary") {
    argument.replaceChildren();
    return;
  }

  const isPiece = kind === "binary";
  const values = isPiece ? PIECES.filter((piece) => piece !== subject.value) : indices.map(String);
  argumentName.textContent = isPiece ? "Other piece" : "Position";
  const labels = isPiece ? values : indexLabels[relation.value];
  argument.replaceChildren(...values.map((value, index) => new Option(labels[index], value)));
  if (values.includes(preferredValue)) argument.value = preferredValue;
}

function readSentence() {
  const constraint = { subject: subject.value, relation: relation.value };
  const kind = activeRelationKind();
  if (kind === "binary") constraint.object = argument.value;
  if (kind === "indexed") constraint.value = Number(argument.value);
  return constraint;
}

function loadSentence() {
  const constraint = constraints[focusIndex];
  subject.value = constraint.subject;
  relation.value = constraint.relation;
  updateArgument(constraint.object ?? String(constraint.value));
}

function solveComparison() {
  const result = solveLayout(constraints, focusIndex);
  if (!result.suggestion) return result;

  let { suggestion } = result;
  if (suggestion.action === "add") {
    suggestion = { ...suggestion, index: constraints.length };
  }

  const afterRules = applySuggestion(constraints, suggestion);
  const remaining = new Set(enumerate(afterRules));
  const kept = result.layouts.find((layout) => remaining.has(layout));
  const rejected = result.layouts.find((layout) => !remaining.has(layout));
  return { ...result, layouts: [kept, rejected], suggestion };
}

function renderBoard(layout) {
  const grid = document.createElement("table");
  grid.className = "board-grid";
  grid.setAttribute("aria-label", "3 by 3 layout");
  const body = grid.createTBody();

  for (const row of indices) {
    const line = body.insertRow();
    for (const col of indices) {
      const cell = line.insertCell();
      const piece = PIECES.find((name) => layout[name].row === row && layout[name].col === col);
      const label = document.createElement("span");
      label.className = "visually-hidden";
      label.textContent = `Row ${row + 1}, column ${col + 1}: ${piece ?? "empty"}`;
      cell.append(label);
      if (piece) {
        const shape = document.createElement("span");
        shape.className = `shape ${piece}`;
        shape.setAttribute("aria-hidden", "true");
        cell.append(shape);
      }
    }
  }

  return grid;
}

function renderInstructions() {
  const items = constraints.map((constraint, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const number = document.createElement("span");
    number.className = "instruction-number";
    number.textContent = index + 1;
    button.type = "button";
    button.setAttribute("aria-pressed", String(index === focusIndex));
    button.append(number, document.createTextNode(` ${displaySentence(constraint)}`));
    button.addEventListener("click", () => {
      focusIndex = index;
      edit = null;
      loadSentence();
      render();
      sentences.children[index].firstElementChild.focus({ preventScroll: true });
    });
    item.append(button);
    return item;
  });
  sentences.replaceChildren(...items);
}

function placeSuggestion() {
  if (apply.hidden) return;

  const rowBox = suggestionRow.getBoundingClientRect();
  const wordBox = sentenceWord.getBoundingClientRect();
  const chipWidth = apply.offsetWidth;
  const space = Math.max(0, (rowBox.width - chipWidth) / 2);
  const desiredOffset = (wordBox.left + wordBox.width / 2) - (rowBox.left + rowBox.width / 2);
  const offset = Math.max(-space, Math.min(space, desiredOffset));
  apply.style.setProperty("--chip-offset", `${offset}px`);
  apply.style.setProperty("--stem-offset", `${desiredOffset - offset}px`);
}

function renderFocusedSentence() {
  const { before, phrase, after } = wording(constraints[focusIndex]);
  const suggestion = edit ? null : comparison.suggestion;
  firstClick.classList.toggle("is-hidden", !suggestion);
  firstClick.textContent = suggestion?.action === "add"
    ? "Click the underlined phrase to add a detail."
    : "Click the underlined word to tighten it.";
  sentenceBefore.textContent = suggestion ? before : before + phrase;
  sentenceWord.hidden = !suggestion;
  sentenceWord.textContent = phrase;
  sentenceAfter.textContent = after;
  apply.hidden = !suggestion;

  if (suggestion?.action === "replace") {
    const replacement = wording(suggestion.constraint).phrase;
    apply.textContent = `${phrase} → ${replacement}`;
  } else if (suggestion) {
    apply.textContent = `Add “${displaySentence(suggestion.constraint)}”`;
  }

  const hasMore = edit && comparison.legalCount > 1;
  compareRemaining.hidden = !hasMore;
  appliedEdit.hidden = !edit || hasMore;
  if (edit) appliedEdit.textContent = `✓  ${edit.label}`;
  placeSuggestion();
}

function renderComparison() {
  const count = comparison.legalCount;
  layoutStatus.dataset.count = count;
  legalCount.textContent = count === 1 ? "1 valid layout — unambiguous" : `${count} valid layouts`;
  announcement.textContent = edit ? ". The alternative no longer fits." : "";
  const layouts = edit ? edit.layouts : comparison.layouts;

  cards.forEach((card, index) => {
    const layout = layouts[index];
    const rejected = Boolean(edit && index === 1);
    card.hidden = !layout;
    card.classList.toggle("is-rejected", rejected);
    const slot = card.querySelector(".grid-slot");
    slot.replaceChildren(...(layout ? [renderBoard(layout)] : []));
    card.querySelector(".rejected-label").hidden = !rejected;
  });
  boards.hidden = count === 0;
  emptyBoards.hidden = count !== 0;
  if (count === 0) emptyBoards.textContent = comparison.reason;
}

function render() {
  comparison = solveComparison();
  renderInstructions();
  renderFocusedSentence();
  renderComparison();
  undo.disabled = history.length === 0;
}

function remember() {
  history.push({ exampleIndex, constraints, focusIndex, edit });
}

function applyCurrentSuggestion() {
  const { suggestion, layouts } = comparison;
  if (!suggestion || edit) return;

  remember();
  edit = { label: apply.textContent, layouts };
  constraints = applySuggestion(constraints, suggestion);
  focusIndex = suggestion.index;
  loadSentence();
  render();
  focusedSentence.focus({ preventScroll: true });
}

function loadExample(index) {
  exampleIndex = index;
  constraints = examples[index].sentences;
  focusIndex = 1;
  edit = null;
  loadSentence();
  render();
}

subject.replaceChildren(...PIECES.map((piece) => new Option(piece, piece)));
relation.replaceChildren(...VOCABULARY.map(({ relation: value, label }) => new Option(label, value)));
subject.addEventListener("change", () => updateArgument());
relation.addEventListener("change", () => updateArgument());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  remember();
  focusIndex = constraints.length;
  constraints = [...constraints, readSentence()];
  edit = null;
  render();
});

replace.addEventListener("click", () => {
  remember();
  constraints = constraints.with(focusIndex, readSentence());
  edit = null;
  render();
});

apply.addEventListener("click", applyCurrentSuggestion);
sentenceWord.addEventListener("click", applyCurrentSuggestion);
compareRemaining.addEventListener("click", () => {
  edit = null;
  render();
  sentenceWord.focus({ preventScroll: true });
});
nextExample.addEventListener("click", () => {
  remember();
  loadExample((exampleIndex + 1) % examples.length);
});
undo.addEventListener("click", () => {
  ({ exampleIndex, constraints, focusIndex, edit } = history.pop());
  loadSentence();
  render();
  (sentenceWord.hidden ? focusedSentence : sentenceWord).focus({ preventScroll: true });
});

loadExample(0);
new ResizeObserver(placeSuggestion).observe(sentencePanel);
