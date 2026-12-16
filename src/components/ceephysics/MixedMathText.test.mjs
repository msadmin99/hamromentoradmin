/**
 * CP-QB08A: MixedMathText is the fix for the Bulk Import preview bug
 * (inline $...$ LaTeX showing as raw source instead of rendered math).
 * Unlike PreviewModal.js's renderStudentHtml (a different product's own
 * pipeline -- DrGutka's RichContent, not CEE Physics'), this component
 * runs KaTeX's auto-render extension over a real mounted DOM node, so
 * it must be exercised with an actual React root + act(), not
 * renderToStaticMarkup (which never fires effects).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";

const win = new JSDOM("<!doctype html><body></body>").window;
globalThis.window = win;
globalThis.document = win.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { createRoot } = await import("react-dom/client");
const { act } = React;
const { loadJsx } = await import("../../test-utils/loadJsx.mjs");
const { default: MixedMathText } = await loadJsx("components/ceephysics/MixedMathText.js");

function mount(html) {
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(React.createElement(MixedMathText, { html }));
  });
  return container;
}

// KaTeX also emits a hidden, accessible MathML <annotation> carrying the
// original TeX source (by design, for screen readers/copy-paste) -- only
// what a reader can actually SEE counts as "still raw", matching the same
// helper PreviewModal.test.mjs already uses for this exact caveat.
function visibleText(container) {
  const c = container.cloneNode(true);
  c.querySelectorAll(".katex-mathml").forEach((n) => n.remove());
  return c.textContent;
}

test("inline $...$ segments render as real KaTeX math, not raw source", () => {
  const container = mount(
    "Position vector $(x,y,z)$ has the same coefficients. $\\vec r=x\\hat i+y\\hat j+z\\hat k$.",
  );
  assert.equal(container.querySelectorAll(".katex").length, 2);
  assert.equal(visibleText(container).includes("$"), false, "no raw $ delimiters should remain visible");
  assert.equal(visibleText(container).includes("\\hat"), false, "no raw LaTeX source should remain visible");
});

test("$$...$$ display math also renders", () => {
  const container = mount("Result: $$\\Delta \\vec r = \\hat i + \\hat j$$");
  assert.equal(container.querySelectorAll(".katex").length, 1);
});

test("plain text with no math stays ordinary, unrendered text", () => {
  const container = mount("Position of a particle in a rectangular co-ordinate system is (3, 2, 5).");
  assert.equal(container.querySelectorAll(".katex").length, 0);
  assert.equal(container.textContent.includes("Position of a particle"), true);
});

test("a malformed/unbalanced delimiter never blanks the surrounding text", () => {
  const container = mount("Unbalanced $x^2 delimiter stays visible.");
  assert.equal(container.textContent.includes("Unbalanced"), true);
  assert.equal(container.textContent.includes("stays visible"), true);
});

test("empty/null input renders nothing (no crash)", () => {
  assert.equal(mount("").innerHTML, "");
  assert.equal(mount(null).innerHTML, "");
});

test("the `as` prop renders a different host element (e.g. li/p) while still katexifying", () => {
  const container = win.document.createElement("ul");
  win.document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(React.createElement(MixedMathText, { html: "$x^2$", as: "li" }));
  });
  const li = container.querySelector("li");
  assert.ok(li, "should render an <li>, not the default <span>");
  assert.equal(li.querySelectorAll(".katex").length, 1);
});

test("an unrelated sibling re-render does not revert already-rendered math back to raw source", () => {
  // CP-QB08A follow-up: dangerouslySetInnerHTML is reapplied by React on
  // every commit that touches this fiber, not only when `html` itself
  // changes -- in production this showed up as every other row's math
  // reverting to raw $...$ source the moment any one row's "Preview"
  // toggle (an unrelated sibling state update) caused BulkImportMcq to
  // re-render. Reproduced here directly: re-render the same tree with an
  // unrelated prop change and confirm the math survives.
  const html = "Given $\\vec{A}=2\\hat{i}+3\\hat{j}$, find its magnitude.";
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  const root = createRoot(container);

  function Parent({ tick }) {
    return React.createElement(
      "div",
      null,
      React.createElement("span", null, `tick=${tick}`),
      React.createElement(MixedMathText, { html }),
    );
  }

  act(() => { root.render(React.createElement(Parent, { tick: 0 })); });
  assert.equal(container.querySelectorAll(".katex").length, 1);

  act(() => { root.render(React.createElement(Parent, { tick: 1 })); });
  assert.equal(container.querySelectorAll(".katex").length, 1, "math must survive an unrelated re-render");
  assert.equal(visibleText(container).includes("$"), false, "no raw $ delimiters should reappear");
});
