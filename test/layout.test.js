import assert from "node:assert/strict";
import test from "node:test";
import {
  applySuggestion,
  enumerate,
  explain,
  pickTwo,
  sentenceFor,
  solveLayout,
} from "../core/layout.js";

const nextTo = { subject: "triangle", relation: "next_to", object: "square" };
const center = { subject: "triangle", relation: "in_center" };

test("enumerates 504 distinct layouts with three pieces in distinct cells", () => {
  const layouts = enumerate([]);
  assert.equal(layouts.length, 504);
  assert.equal(new Set(layouts.map(JSON.stringify)).size, 504);
  for (const layout of layouts) {
    assert.deepEqual(Object.keys(layout), ["triangle", "square", "circle"]);
    assert.equal(new Set(Object.values(layout)).size, 3);
  }
});

test("enumerates the known count for every relation", () => {
  const binary = {
    next_to: 168,
    left_of: 42,
    right_of: 42,
    above: 42,
    below: 42,
    same_row: 126,
    same_column: 126,
    diagonal_to: 112,
  };
  for (const [relation, count] of Object.entries(binary)) {
    assert.equal(enumerate([{ ...nextTo, relation }]).length, count, relation);
  }
  const unary = { in_corner: 224, in_center: 56, on_edge: 224 };
  for (const [relation, count] of Object.entries(unary)) {
    assert.equal(enumerate([{ ...center, relation }]).length, count, relation);
  }
  for (const relation of ["in_row", "in_column"]) {
    for (const value of [0, 1, 2]) {
      assert.equal(enumerate([{ subject: "triangle", relation, value }]).length, 168, relation);
    }
  }
});

test("combines constraints and handles zero or one legal layout", () => {
  const impossible = [center, { ...center, relation: "in_corner" }];
  const unique = [
    center,
    { subject: "square", relation: "above", object: "triangle" },
    { subject: "circle", relation: "right_of", object: "square" },
  ];
  assert.equal(enumerate(impossible).length, 0);
  assert.deepEqual(pickTwo(impossible, 0), []);
  assert.equal(explain(impossible, 0).suggestion, null);
  assert.equal(enumerate(unique).length, 1);
  assert.deepEqual(pickTwo(unique, 0), enumerate(unique));
  assert.equal(explain(unique, 0).suggestion, null);
  assert.match(explain(unique, 0).reason, /Exactly one layout/);
});

test("v1 follows enumeration and v2 deterministically shows opposing directions", () => {
  const constraints = [nextTo];
  const v1 = pickTwo(constraints, 0, "v1");
  assert.deepEqual(v1, enumerate(constraints).slice(0, 2));
  assert.deepEqual(v1[0].triangle, v1[1].triangle);
  assert.deepEqual(v1[0].square, v1[1].square);

  const v2 = pickTwo(constraints, 0, "v2");
  for (let i = 0; i < 6; i++) assert.deepEqual(pickTwo(constraints, 0, "v2"), v2);
  assert.deepEqual(v2.map(({ triangle, square }) => triangle.col - square.col), [-1, 1]);
  assert.deepEqual(v2[0].circle, v2[1].circle);
  assert.ok(v2.every((layout) => enumerate(constraints).includes(layout)));
});

test("v2 uses the selected sentence when scoring which pieces should move", () => {
  const constraints = [
    { subject: "square", relation: "in_corner" },
    { subject: "circle", relation: "in_row", value: 1 },
  ];
  const squareFocus = pickTwo(constraints, 0);
  const circleFocus = pickTwo(constraints, 1);
  assert.notDeepEqual(squareFocus[0].square, squareFocus[1].square);
  assert.deepEqual(squareFocus[0].circle, squareFocus[1].circle);
  assert.notDeepEqual(circleFocus[0].circle, circleFocus[1].circle);
  assert.deepEqual(circleFocus[0].square, circleFocus[1].square);
});

test("explain cites the displayed alternatives and suggests a strict replacement", () => {
  const constraints = [nextTo, { ...center, subject: "square" }];
  const { reason, suggestion } = explain(constraints, 0);
  assert.match(reason, /next to.*above.*below/);
  assert.equal(suggestion.action, "replace");
  assert.equal(suggestion.index, 0);
  assert.equal(suggestion.sentence, sentenceFor(suggestion.constraint));
  const before = enumerate(constraints);
  const after = enumerate(applySuggestion(constraints, suggestion));
  assert.equal(after.length, suggestion.legalCount);
  assert.ok(after.length < before.length);
  assert.ok(after.every((layout) => before.includes(layout)));
  assert.equal(pickTwo(constraints, 0).filter((layout) => after.includes(layout)).length, 1);
});

test("explain can add a sentence when a focused piece already has a fixed position", () => {
  const constraints = [center];
  const result = solveLayout(constraints, 0);
  assert.match(result.reason, /same cells/);
  assert.equal(result.suggestion.action, "add");
  assert.equal(result.suggestion.index, 1);
  assert.notEqual(result.suggestion.constraint.subject, "triangle");
  const after = enumerate(applySuggestion(constraints, result.suggestion));
  assert.equal(after.length, result.suggestion.legalCount);
  assert.equal(result.layouts.filter((layout) => after.includes(layout)).length, 1);
  assert.ok(after.every((layout) => layout.triangle.row === 1 && layout.triangle.col === 1));
});

test("rejects malformed constraints, focus indices, and version names", () => {
  assert.throws(() => enumerate([{ ...nextTo, object: "triangle" }]), /different known object/);
  assert.throws(() => enumerate([{ ...center, relation: "toString" }]), /known subject and relation/);
  assert.throws(() => enumerate([{ ...center, relation: "in_row", value: 3 }]), /0, 1, or 2/);
  assert.throws(() => enumerate([{ ...center, value: 1 }]), /Unexpected field/);
  assert.throws(() => pickTwo([center], 1), /focusIndex/);
  assert.throws(() => pickTwo([center], 0, "v3"), /version/);
});
