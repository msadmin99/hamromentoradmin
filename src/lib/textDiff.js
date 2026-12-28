// QB-DUP Phase 1 (owner-approved 2026-12-28): word-level differences for
// the side-by-side duplicate comparison. The owner asked for the compare
// view to mark what actually differs, rather than leaving faculty to spot
// it by eye.
//
// Deliberately operates on the *text content*, with HTML stripped, and
// renders the marked-up result in its own strip rather than trying to
// inject <mark> into the original markup. Question text here routinely
// carries HTML and LaTeX; splicing highlight tags into that would risk
// corrupting a formula or producing invalid markup for the sake of a
// visual cue. Comparing the rendered words is what a human comparing the
// two questions is doing anyway.
//
// No new dependency: a standard LCS table over word tokens. Inputs are
// one question stem/option/explanation, so the O(n*m) table is tiny.

/** Strips tags and collapses whitespace, so two questions that differ only
 * in markup (a <b> around a word, say) don't read as different text. */
export function toPlainText(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** Case- and punctuation-insensitive comparison key, matching the
 * backend's own normalize_text() in qbank/duplicate_detection.py so the
 * UI never calls two things different that the server calls identical. */
export function normalizeForCompare(html) {
  return toPlainText(html)
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isSameText(a, b) {
  return normalizeForCompare(a) === normalizeForCompare(b);
}

function tokenize(text) {
  return toPlainText(text).split(" ").filter(Boolean);
}

function compareKey(token) {
  return token.toLowerCase().replace(/[^\w]/g, "");
}

/**
 * Word-level diff of two strings.
 *
 * Returns { left, right }, each an array of { text, changed }. `left`
 * describes the first string (changed = removed/altered), `right` the
 * second (changed = added/altered). Rendering each side separately keeps
 * the two columns of the compare dialog independently readable, which a
 * single merged diff stream would not.
 */
export function diffWords(a, b) {
  const leftTokens = tokenize(a);
  const rightTokens = tokenize(b);
  const n = leftTokens.length;
  const m = rightTokens.length;

  // LCS length table.
  const lcs = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      lcs[i][j] = compareKey(leftTokens[i]) === compareKey(rightTokens[j])
        ? lcs[i + 1][j + 1] + 1
        : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const left = [];
  const right = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (compareKey(leftTokens[i]) === compareKey(rightTokens[j])) {
      left.push({ text: leftTokens[i], changed: false });
      right.push({ text: rightTokens[j], changed: false });
      i += 1;
      j += 1;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      left.push({ text: leftTokens[i], changed: true });
      i += 1;
    } else {
      right.push({ text: rightTokens[j], changed: true });
      j += 1;
    }
  }
  while (i < n) {
    left.push({ text: leftTokens[i], changed: true });
    i += 1;
  }
  while (j < m) {
    right.push({ text: rightTokens[j], changed: true });
    j += 1;
  }

  return { left, right };
}

/**
 * Field-by-field summary of how an import row differs from the existing
 * question it duplicates. Options are compared positionally *and* as a
 * set, so reordered options are reported as reordered rather than as four
 * separate changes -- the same distinction the backend's
 * duplicate_detection.py draws.
 */
export function summarizeDifferences(questionA, questionB) {
  const differences = [];

  if (!isSameText(questionA?.text, questionB?.text)) {
    differences.push({ field: "Question statement", kind: "changed" });
  }

  const optionsA = (questionA?.options || []).map((o) => o.text);
  const optionsB = (questionB?.options || []).map((o) => o.text);
  const keysA = optionsA.map(normalizeForCompare);
  const keysB = optionsB.map(normalizeForCompare);
  const sameOrder = keysA.length === keysB.length && keysA.every((k, index) => k === keysB[index]);
  const sameSet = keysA.length === keysB.length
    && [...keysA].sort().join("|") === [...keysB].sort().join("|");

  if (!sameOrder && sameSet) {
    differences.push({ field: "Options", kind: "reordered" });
  } else if (!sameOrder) {
    const changed = keysA.filter((k, index) => k !== keysB[index]).length
      + Math.abs(keysA.length - keysB.length);
    differences.push({ field: "Options", kind: "changed", count: changed });
  }

  const correctA = (questionA?.options || []).findIndex((o) => o.is_correct);
  const correctB = (questionB?.options || []).findIndex((o) => o.is_correct);
  // Only meaningful when the options themselves line up; otherwise the
  // "Options" entry above already says they differ.
  if (sameOrder && correctA !== correctB) {
    differences.push({ field: "Correct answer", kind: "changed" });
  }

  const explanationA = questionA?.explanation;
  const explanationB = questionB?.explanation;
  const blocksA = (questionA?.explanation_blocks || []).length;
  const blocksB = (questionB?.explanation_blocks || []).length;
  if (blocksA || blocksB) {
    if (blocksA !== blocksB) {
      differences.push({ field: "Explanation", kind: "changed" });
    }
  } else if (!isSameText(explanationA, explanationB)) {
    differences.push({ field: "Explanation", kind: "changed" });
  }

  return differences;
}
