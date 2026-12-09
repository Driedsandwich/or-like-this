export const PIECES = Object.freeze(["triangle", "square", "circle"]);
export const BOARD_SIZE = 3;

const adjacent = (row, col) => Math.abs(row) + Math.abs(col) === 1;
const boundary = (index) => index === 0 || index === BOARD_SIZE - 1;

const relations = {
  next_to: { kind: "binary", label: "next to", test: adjacent },
  left_of: { kind: "binary", label: "left of", test: (row, col) => row === 0 && col === -1 },
  right_of: { kind: "binary", label: "right of", test: (row, col) => row === 0 && col === 1 },
  above: { kind: "binary", label: "above", test: (row, col) => row === -1 && col === 0 },
  below: { kind: "binary", label: "below", test: (row, col) => row === 1 && col === 0 },
  same_row: { kind: "binary", label: "in the same row as", test: (row) => row === 0 },
  same_column: { kind: "binary", label: "in the same column as", test: (_, col) => col === 0 },
  diagonal_to: {
    kind: "binary",
    label: "diagonally adjacent to",
    test: (row, col) => Math.abs(row) === 1 && Math.abs(col) === 1,
  },
  in_corner: {
    kind: "unary",
    label: "in a corner",
    test: (row, col) => boundary(row) && boundary(col),
  },
  in_center: { kind: "unary", label: "in the center", test: (row, col) => row === 1 && col === 1 },
  on_edge: {
    kind: "unary",
    label: "on an edge outside the corners",
    test: (row, col) => boundary(row) !== boundary(col),
  },
  in_row: { kind: "indexed", label: "in row", test: (row, _, value) => row === value },
  in_column: { kind: "indexed", label: "in column", test: (_, col, value) => col === value },
};

export const VOCABULARY = Object.freeze(Object.entries(relations).map(([relation, { kind, label }]) =>
  Object.freeze({ relation, kind, label }),
));

const cells = Array.from({ length: BOARD_SIZE ** 2 }, (_, index) => Object.freeze({
  row: Math.floor(index / BOARD_SIZE),
  col: index % BOARD_SIZE,
}));

// The loop order defines the v1 baseline and the final tie-break for v2.
const allLayouts = [];
for (const triangle of cells) {
  for (const square of cells) {
    if (square === triangle) continue;
    for (const circle of cells) {
      if (circle !== triangle && circle !== square) {
        allLayouts.push(Object.freeze({ triangle, square, circle }));
      }
    }
  }
}

export const ALL_CONSTRAINTS = Object.freeze(PIECES.flatMap((subject) =>
  VOCABULARY.flatMap(({ relation, kind }) => {
    if (kind === "binary") {
      return PIECES.filter((object) => object !== subject)
        .map((object) => Object.freeze({ subject, relation, object }));
    }
    if (kind === "indexed") {
      return Array.from({ length: BOARD_SIZE }, (_, value) =>
        Object.freeze({ subject, relation, value }),
      );
    }
    return [Object.freeze({ subject, relation })];
  }),
));

function constraintKind(constraint) {
  if (constraint === null || typeof constraint !== "object" || Array.isArray(constraint)) {
    throw new TypeError("Each constraint must be an object.");
  }
  const { subject, relation, object, value } = constraint;
  if (!PIECES.includes(subject) || typeof relation !== "string" || !Object.hasOwn(relations, relation)) {
    throw new TypeError("Each constraint needs a known subject and relation.");
  }
  const { kind } = relations[relation];
  const fields = kind === "binary" ? ["subject", "relation", "object"]
    : kind === "indexed" ? ["subject", "relation", "value"] : ["subject", "relation"];
  if (Object.keys(constraint).some((field) => !fields.includes(field))) {
    throw new TypeError(`Unexpected field for ${relation}.`);
  }
  if (kind === "binary" && (!PIECES.includes(object) || object === subject)) {
    throw new TypeError("A binary relation needs a different known object piece.");
  }
  if (kind === "indexed" && (!Number.isInteger(value) || value < 0 || value >= BOARD_SIZE)) {
    throw new RangeError("A row or column must be 0, 1, or 2.");
  }
  return kind;
}

function coordinates(layout, { subject, object }) {
  const position = layout[subject];
  if (object === undefined) return position;
  return { row: position.row - layout[object].row, col: position.col - layout[object].col };
}

function matches(layout, constraint) {
  const { row, col } = coordinates(layout, constraint);
  return relations[constraint.relation].test(row, col, constraint.value);
}

export function sentenceFor(constraint) {
  const kind = constraintKind(constraint);
  const { subject, relation, object, value } = constraint;
  const tail = kind === "binary" ? ` the ${object}` : kind === "indexed" ? ` ${value}` : "";
  return `Put the ${subject} ${relations[relation].label}${tail}.`;
}

export function enumerate(constraints) {
  if (!Array.isArray(constraints)) throw new TypeError("constraints must be an array.");
  for (const constraint of constraints) constraintKind(constraint);
  return allLayouts.filter((layout) => constraints.every((constraint) => matches(layout, constraint)));
}

function focusedConstraint(constraints, focusIndex) {
  if (focusIndex === undefined) return constraints.at(-1);
  if (!Number.isInteger(focusIndex) || focusIndex < 0 || focusIndex >= constraints.length) {
    throw new RangeError("focusIndex must identify a sentence in constraints.");
  }
  return constraints[focusIndex];
}

export function mentionedPieces(constraint) {
  return constraint.object === undefined ? [constraint.subject] : [constraint.subject, constraint.object];
}

function selectLayouts(legal, focus, version) {
  if (version !== "v1" && version !== "v2") throw new RangeError("version must be v1 or v2.");
  if (version === "v1" || !focus || legal.length <= 1) return legal.slice(0, 2);

  const named = mentionedPieces(focus);
  const others = PIECES.filter((piece) => !named.includes(piece));
  const appearances = legal.map((layout) => coordinates(layout, focus));
  let bestPair;
  let bestMovement = -1;
  let bestDifference = -1;
  let fewestOthers = Infinity;
  for (let first = 0; first < legal.length - 1; first++) {
    for (let second = first + 1; second < legal.length; second++) {
      const a = legal[first];
      const b = legal[second];
      const movement = Number(named.some((piece) => a[piece] !== b[piece]));
      if (movement < bestMovement) continue;
      const difference = (appearances[first].row - appearances[second].row) ** 2
        + (appearances[first].col - appearances[second].col) ** 2;
      if (movement === bestMovement && difference < bestDifference) continue;
      const otherMoves = others.filter((piece) => a[piece] !== b[piece]).length;
      if (movement === bestMovement && difference === bestDifference && otherMoves >= fewestOthers) {
        continue;
      }
      bestPair = [a, b];
      bestMovement = movement;
      bestDifference = difference;
      fewestOthers = otherMoves;
    }
  }
  return bestPair;
}

export function pickTwo(constraints, focusIndex, version = "v2") {
  const legal = enumerate(constraints);
  return selectLayouts(legal, focusedConstraint(constraints, focusIndex), version);
}

function direction({ row, col }) {
  if (row === 0) return col < 0 ? "left of" : "right of";
  if (col === 0) return row < 0 ? "above" : "below";
  return `diagonally ${row < 0 ? "above" : "below"} and to the ${col < 0 ? "left" : "right"} of`;
}

function positionLabel({ row, col }) {
  return `row ${row}, column ${col}`;
}

function reasonFor([first, second], focus) {
  if (!first) return "No layout satisfies all the sentences.";
  if (!second) return "Exactly one layout satisfies all the sentences.";
  if (!focus) return "Multiple layouts fit. Add a sentence to focus the comparison.";

  const { subject, object, relation } = focus;
  const label = relations[relation].label;
  const a = coordinates(first, focus);
  const b = coordinates(second, focus);
  if (object && (a.row !== b.row || a.col !== b.col)) {
    const from = direction(a);
    const to = direction(b);
    if (from !== to) {
      return `“${label}” allows the ${subject} ${from} the ${object} or ${to} it.`;
    }
    const gap = ({ row, col }) => {
      const cellsApart = Math.abs(row) + Math.abs(col);
      return `${cellsApart} ${cellsApart === 1 ? "cell" : "cells"}`;
    };
    return `“${label}” allows the ${subject} ${gap(a)} or ${gap(b)} ${from} the ${object}.`;
  }
  const moved = mentionedPieces(focus).find((piece) => first[piece] !== second[piece]);
  if (moved) {
    return `“${label}” allows the ${moved} at ${positionLabel(first[moved])} or ${positionLabel(second[moved])}.`;
  }
  return "The pieces in this sentence stay in the same cells in both layouts. Other pieces move.";
}

function replacementFor(candidate, focus) {
  return candidate.subject === focus.subject && candidate.object === focus.object
    && allLayouts.every((layout) => !matches(layout, candidate) || matches(layout, focus));
}

function suggest(legal, [first, second], focus, focusIndex, constraintCount) {
  if (!first || !second) return null;
  const named = focus ? mentionedPieces(focus) : [];
  let best;
  let bestPriority = Infinity;
  for (const candidate of ALL_CONSTRAINTS) {
    // A binary addition describes the focused pair. Unary additions can pin any moving piece.
    if (candidate.object !== undefined && !mentionedPieces(candidate).every((piece) => named.includes(piece))) {
      continue;
    }
    if (matches(first, candidate) === matches(second, candidate)) continue;

    const replace = Boolean(focus && replacementFor(candidate, focus));
    const priority = replace ? 0 : named.includes(candidate.subject) ? 1 : 2;
    if (priority > bestPriority) continue;
    const legalCount = legal.filter((layout) => matches(layout, candidate)).length;
    if (priority === bestPriority && legalCount >= best.legalCount) continue;
    best = {
      action: replace ? "replace" : "add",
      index: replace ? focusIndex : constraintCount,
      constraint: candidate,
      sentence: sentenceFor(candidate),
      legalCount,
    };
    bestPriority = priority;
  }
  return best ?? null;
}

export function applySuggestion(constraints, suggestion) {
  const updated = constraints.slice();
  updated[suggestion.index] = suggestion.constraint;
  return updated;
}

export function solveLayout(constraints, focusIndex, version = "v2") {
  const legal = enumerate(constraints);
  const focus = focusedConstraint(constraints, focusIndex);
  const layouts = selectLayouts(legal, focus, version);
  return {
    legalCount: legal.length,
    layouts,
    reason: reasonFor(layouts, focus),
    suggestion: suggest(legal, layouts, focus, focusIndex ?? constraints.length - 1, constraints.length),
  };
}

export function explain(constraints, focusIndex, version = "v2") {
  const { reason, suggestion } = solveLayout(constraints, focusIndex, version);
  return { reason, suggestion };
}
