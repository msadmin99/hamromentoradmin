import assert from "node:assert/strict";
import test from "node:test";

import { diffWords, isSameText, normalizeForCompare, summarizeDifferences, toPlainText } from "./textDiff.js";

test("toPlainText strips markup and collapses whitespace", () => {
  assert.equal(toPlainText("<b>Current</b>  of   4.8<br/>amperes"), "Current of 4.8 amperes");
  assert.equal(toPlainText("a &amp; b&nbsp;c"), "a & b c");
  assert.equal(toPlainText(null), "");
});

test("normalizeForCompare ignores case and punctuation", () => {
  assert.equal(normalizeForCompare("Ohm's Law?"), normalizeForCompare("ohms law"));
});

test("markup-only differences do not count as a change", () => {
  assert.ok(isSameText("<b>Same</b> text?", "Same text?"));
});

test("diffWords marks only the words that actually differ", () => {
  const { left, right } = diffWords("the current is 4.8 amperes", "the current is 9.6 amperes");
  assert.deepEqual(left.filter((t) => t.changed).map((t) => t.text), ["4.8"]);
  assert.deepEqual(right.filter((t) => t.changed).map((t) => t.text), ["9.6"]);
  // Everything else is reported as unchanged on both sides.
  assert.deepEqual(left.filter((t) => !t.changed).map((t) => t.text), ["the", "current", "is", "amperes"]);
});

test("diffWords reports nothing changed for identical text", () => {
  const { left, right } = diffWords("same words here", "same words here");
  assert.ok(left.every((t) => !t.changed));
  assert.ok(right.every((t) => !t.changed));
});

test("diffWords handles pure additions and removals", () => {
  const added = diffWords("one two", "one two three");
  assert.deepEqual(added.right.filter((t) => t.changed).map((t) => t.text), ["three"]);
  assert.ok(added.left.every((t) => !t.changed));

  const removed = diffWords("one two three", "one two");
  assert.deepEqual(removed.left.filter((t) => t.changed).map((t) => t.text), ["three"]);
});

test("diffWords copes with an empty side", () => {
  const { left, right } = diffWords("", "brand new");
  assert.equal(left.length, 0);
  assert.deepEqual(right.map((t) => t.text), ["brand", "new"]);
});

function question(text, optionTexts, correctIndex = 0, extra = {}) {
  return {
    text,
    options: optionTexts.map((t, i) => ({ id: i, text: t, is_correct: i === correctIndex })),
    ...extra,
  };
}

test("summarizeDifferences reports an identical pair as no differences", () => {
  const a = question("Same?", ["A", "B", "C", "D"]);
  const b = question("Same?", ["A", "B", "C", "D"]);
  assert.deepEqual(summarizeDifferences(a, b), []);
});

test("summarizeDifferences flags a changed statement", () => {
  const a = question("First?", ["A", "B", "C", "D"]);
  const b = question("Second?", ["A", "B", "C", "D"]);
  assert.deepEqual(summarizeDifferences(a, b), [{ field: "Question statement", kind: "changed" }]);
});

test("summarizeDifferences distinguishes reordered options from changed ones", () => {
  const a = question("Same?", ["A", "B", "C", "D"]);
  const reordered = question("Same?", ["B", "A", "C", "D"]);
  assert.deepEqual(
    summarizeDifferences(a, reordered).filter((d) => d.field === "Options"),
    [{ field: "Options", kind: "reordered" }],
  );

  const changed = question("Same?", ["A", "B", "C", "Z"]);
  assert.deepEqual(
    summarizeDifferences(a, changed).filter((d) => d.field === "Options"),
    [{ field: "Options", kind: "changed", count: 1 }],
  );
});

test("summarizeDifferences flags a different correct answer", () => {
  const a = question("Same?", ["A", "B", "C", "D"], 0);
  const b = question("Same?", ["A", "B", "C", "D"], 2);
  assert.deepEqual(summarizeDifferences(a, b), [{ field: "Correct answer", kind: "changed" }]);
});

test("summarizeDifferences compares explanations, preferring blocks when present", () => {
  const a = question("Same?", ["A", "B", "C", "D"], 0, { explanation: "Because x." });
  const b = question("Same?", ["A", "B", "C", "D"], 0, { explanation: "Because y." });
  assert.deepEqual(summarizeDifferences(a, b), [{ field: "Explanation", kind: "changed" }]);

  const blocksA = question("Same?", ["A", "B", "C", "D"], 0, { explanation_blocks: [{ id: 1 }] });
  const blocksB = question("Same?", ["A", "B", "C", "D"], 0, { explanation_blocks: [{ id: 1 }, { id: 2 }] });
  assert.deepEqual(summarizeDifferences(blocksA, blocksB), [{ field: "Explanation", kind: "changed" }]);
});

test("summarizeDifferences tolerates a missing options array", () => {
  assert.deepEqual(summarizeDifferences({ text: "x" }, { text: "x" }), []);
});
