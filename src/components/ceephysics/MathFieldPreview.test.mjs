/**
 * G12-5B (Phase 5B, 2026-12-29): tests for the rendered-mathematics
 * preview shown in the Grade-XII import review step.
 *
 * MathFieldPreview is the single rendering path all four Grade-XII
 * import flows now use, so exercising it here covers the notation
 * requirements for all four rather than four times over. The academic
 * flow's own field map (AcademicRowPreview) is mounted too, because that is
 * where the acceptance case lives: a formula carrying "[M L^2 T^-2]".
 *
 * Mounted against a real DOM with act(), not renderToStaticMarkup --
 * MixedMathText does its work in an effect, which static markup never
 * fires (same reason MixedMathText.test.mjs does it this way).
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

const { default: MathFieldPreview } = await loadJsx("components/ceephysics/MathFieldPreview.js");
const { default: AcademicRowPreview } = await loadJsx("components/ceephysics/AcademicRowPreview.js", {
  stubs: {
    // ExplanationPreview (reused here for content blocks) pulls in
    // lib/graphPlot, whose own extensionless relative import of
    // ./safeMathEval plain `node --test` cannot resolve -- a limitation
    // of the loadJsx helper, not of the component. Stubbed because none
    // of these cases uses a `graph` block.
    "lib/graphPlot": "export const buildGraphSvg = () => null;",
  },
});
const { ACADEMIC_KINDS } = await loadJsx("components/ceephysics/academicKinds.js");

function mount(element) {
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  act(() => {
    createRoot(container).render(element);
  });
  return container;
}

function field(props) {
  return mount(React.createElement(MathFieldPreview, props));
}

/** KaTeX emits a hidden MathML <annotation> carrying the original TeX for
 * screen readers; it is not what a reviewer sees. */
function visibleText(container) {
  const clone = container.cloneNode(true);
  clone.querySelectorAll(".katex-mathml").forEach((n) => n.remove());
  return clone.textContent;
}

function warningText(container) {
  return [...container.querySelectorAll(".bg-rose-50, .bg-amber-50")].map((n) => n.textContent).join(" ");
}

// ---------------------------------------------------------------
// Notation coverage
// ---------------------------------------------------------------

test("a bare-LaTeX field renders as display maths", () => {
  const c = field({ label: "Expression", value: "\\tau = I\\alpha", mode: "bare" });
  assert.equal(c.querySelectorAll(".katex").length, 1);
  assert.ok(c.querySelector(".katex-display"), "mode 'bare' must render display maths");
});

test("an inline field renders inline, not as display", () => {
  const c = field({ label: "SI unit", value: "\\mathrm{kg\\,m^2}", mode: "inline" });
  assert.equal(c.querySelectorAll(".katex").length, 1);
  assert.equal(c.querySelector(".katex-display"), null, "mode 'inline' must not render display maths");
});

test("prose renders only its $...$ segments and leaves the words alone", () => {
  const c = field({
    label: "Statement",
    value: "Prove that $\\tau = I\\alpha$ for a rigid body.",
    mode: "prose",
  });
  assert.equal(c.querySelectorAll(".katex").length, 1);
  assert.ok(visibleText(c).includes("for a rigid body"), "surrounding prose must stay readable");
});

test("$$...$$ display segments inside prose render as display maths", () => {
  const c = field({ label: "Result", value: "Therefore $$\\vec L = I\\vec\\omega$$", mode: "prose" });
  assert.ok(c.querySelector(".katex-display"), "a $$ segment must render as display maths");
});

test("superscripts, subscripts, Greek letters and fractions all render", () => {
  for (const value of ["I_{\\text{cm}}", "\\omega^{2}", "\\alpha\\beta\\Omega", "\\frac{1}{2}I\\omega^2", "\\dfrac{a}{b}"]) {
    const c = field({ label: "Expression", value, mode: "bare" });
    assert.equal(c.querySelectorAll(".katex").length, 1, `${value} should render`);
    assert.equal(warningText(c), "", `${value} is valid and must not warn`);
  }
});

// ---------------------------------------------------------------
// Problems must be visible, never silent
// ---------------------------------------------------------------

test("an unsupported KaTeX command is reported, not silently dropped", () => {
  const c = field({ label: "SI unit", value: "\\SI{5}{\\metre}", mode: "inline" });
  const warning = warningText(c);
  assert.ok(warning.includes("cannot render"), "an unsupported macro must raise a visible warning");
  assert.ok(warning.includes("\\SI"), "the warning should name the offending command");
});

test("\\mbox is reported too (it is not in the app's KaTeX build)", () => {
  assert.ok(warningText(field({ label: "X", value: "\\mbox{hi}", mode: "bare" })).includes("cannot render"));
});

test("malformed notation (an unbalanced brace) is reported", () => {
  const c = field({ label: "Final result", value: "\\frac{1}{2 I\\omega^2", mode: "bare" });
  assert.ok(warningText(c).includes("cannot render"), "an unbalanced brace must raise a visible warning");
});

test("an unbraced negative exponent is flagged even though KaTeX renders it happily", () => {
  // The Phase 4 defect, reproduced. It is valid LaTeX, so no render error
  // exists to catch -- only this notation check finds it.
  const c = field({ label: "Dimensional formula", value: "[M L^2 T^-2]", mode: "inline" });
  assert.equal(c.querySelectorAll(".katex").length, 1, "it still renders -- that is the trap");
  assert.equal(warningText(c).includes("cannot render"), false, "there is no render error to report");
  assert.ok(warningText(c).includes("not braced"), "but the notation must be flagged");
  assert.ok(warningText(c).includes("^{-2}"), "and the fix should be spelled out");
});

test("a correctly braced exponent is not flagged", () => {
  const c = field({ label: "Dimensional formula", value: "[M L^2 T^{-2}]", mode: "inline" });
  assert.equal(c.querySelectorAll(".katex").length, 1);
  assert.equal(warningText(c), "", "the corrected form must be accepted silently");
});

test("a $ in a bare-LaTeX field is flagged", () => {
  const c = field({ label: "Expression", value: "$E = mc^2$", mode: "bare" });
  assert.ok(warningText(c).includes("remove the"), "a $ in a bare field must be flagged");
});

test("a $ in a prose field is normal and is not flagged", () => {
  assert.equal(warningText(field({ label: "Statement", value: "Given $x^2$.", mode: "prose" })), "");
});

// ---------------------------------------------------------------
// Read-only and non-destructive
// ---------------------------------------------------------------

test("the raw source is shown verbatim beside the rendered output", () => {
  const raw = "[M L^2 T^-2]";
  const c = field({ label: "Dimensional formula", value: raw, mode: "inline" });
  const code = c.querySelector("code");
  assert.ok(code, "the raw source should be shown as well as the rendered form");
  assert.equal(code.textContent, raw, "the raw source must be displayed unchanged");
});

test("previewing does not mutate the value it was given", () => {
  const row = { dimensional_formula: "[M L^2 T^-2]" };
  const snapshot = JSON.stringify(row);
  field({ label: "Dimensional formula", value: row.dimensional_formula, mode: "inline" });
  assert.equal(JSON.stringify(row), snapshot, "the staged row must be untouched by previewing");
});

test("an empty or missing value renders nothing at all", () => {
  assert.equal(field({ label: "X", value: "", mode: "bare" }).innerHTML, "");
  assert.equal(field({ label: "X", value: undefined, mode: "bare" }).innerHTML, "");
  assert.equal(field({ label: "X", value: null, mode: "prose" }).innerHTML, "");
});

// ---------------------------------------------------------------
// The academic flow's own field map (Formula / Derivation / Q & A)
// ---------------------------------------------------------------

test("ACCEPTANCE: a staged formula carrying [M L^2 T^-2] shows the exponent rendered, before confirmation", () => {
  const c = mount(
    React.createElement(AcademicRowPreview, {
      kind: ACADEMIC_KINDS.formulas,
      raw: {
        name: "Rotational kinetic energy",
        expression_latex: "K = \\frac{1}{2} I \\omega^2",
        si_unit: "J",
        dimensional_formula: "[M L^2 T^-2]",
        symbols: [{ symbol: "I", meaning: "Moment of inertia about the axis", unit: "\\mathrm{kg\\,m^2}" }],
      },
    }),
  );
  // Expression, SI unit, dimensional formula, symbol and symbol unit.
  assert.ok(c.querySelectorAll(".katex").length >= 4, "every mathematical field should be rendered");
  assert.ok(visibleText(c).includes("Moment of inertia"), "symbol meanings should be shown");
  assert.ok(warningText(c).includes("not braced"), "the unbraced exponent must be flagged in the review step");
  assert.ok(
    [...c.querySelectorAll("code")].some((n) => n.textContent === "[M L^2 T^-2]"),
    "the raw value must be visible beside the rendered form",
  );
});

test("a staged derivation renders its bare-LaTeX fields and its content blocks", () => {
  const c = mount(
    React.createElement(AcademicRowPreview, {
      kind: ACADEMIC_KINDS.derivations,
      raw: {
        title: "Torque and angular acceleration",
        statement: "Prove that $\\tau = I\\alpha$.",
        physical_principle: "Newton's second law applied to $m_i$.",
        starting_equation: "F_i = m_i a_i",
        final_result: "\\tau = I\\alpha",
        derivation_blocks: [
          { id: "b1", type: "paragraph", order: 1, content: { text: "Consider $m_i$ at radius $r_i$." } },
          { id: "b2", type: "final_result", order: 2, content: { latex: "\\tau = I\\alpha" } },
        ],
      },
    }),
  );
  assert.ok(c.querySelectorAll(".katex").length >= 5, "fields and blocks should both render");
  assert.equal(warningText(c), "", "this record is correct and must not warn");
});

test("a staged Q & A entry renders its question and answer summary", () => {
  const c = mount(
    React.createElement(AcademicRowPreview, {
      kind: ACADEMIC_KINDS["concept-questions"],
      raw: {
        question_text: "Why does $I$ change when the axis moves?",
        answer_summary: "Because $I=\\sum m_i r_i^2$ depends on the distances $r_i$.",
        answer_blocks: [{ id: "a1", type: "core_concept", order: 1, content: { text: "Parallel axis theorem." } }],
      },
    }),
  );
  assert.ok(c.querySelectorAll(".katex").length >= 3);
  assert.ok(visibleText(c).includes("Parallel axis theorem"), "answer blocks should render");
});

// ---------------------------------------------------------------
// Inline diagrams (G12-5C): the `diagram_svg` field is not a content
// block, so the blocks preview never covered it.
// ---------------------------------------------------------------

const TEST_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200" width="240" height="200">'
  + '<circle cx="120" cy="105" r="70" fill="#E8F1FB" stroke="#1F4E79" stroke-width="2"/>'
  + '<text x="146" y="80" font-size="13">r</text></svg>';

function derivationWith(diagram) {
  return mount(
    React.createElement(AcademicRowPreview, {
      kind: ACADEMIC_KINDS.derivations,
      raw: { title: "Diagram test", statement: "Prove $\\tau = I\\alpha$.", diagram_svg: diagram },
    }),
  );
}

test("a diagram_svg field renders as a real diagram, not as raw SVG text", () => {
  const c = derivationWith(TEST_SVG);
  const svg = c.querySelector("svg");
  assert.ok(svg, "the SVG should be rendered as an element");
  assert.ok(svg.querySelector("circle"), "its shapes should be present");
  assert.equal(
    visibleText(c).includes("<svg"),
    false,
    "the raw markup must not be shown to the reviewer as text",
  );
});

test("a diagram_svg field keeps its viewBox so it can scale", () => {
  assert.equal(derivationWith(TEST_SVG).querySelector("svg").getAttribute("viewBox"), "0 0 240 200");
});

test("unsafe SVG is sanitised before the preview renders it", () => {
  // The preview must show what will be STORED, not what was uploaded --
  // otherwise a reviewer approves a diagram that then loses part of
  // itself on import.
  const c = derivationWith(
    TEST_SVG.replace("</svg>", '<script>alert(1)</script><a href="javascript:alert(2)"><rect/></a></svg>'),
  );
  assert.equal(c.querySelectorAll("script").length, 0, "no <script> may survive into the preview");
  assert.equal(c.querySelectorAll("a").length, 0, "no <a> may survive into the preview");
  assert.ok(c.querySelector("svg"), "the diagram itself still renders");
});

test("a diagram_svg that is not an SVG at all is called out, not rendered silently", () => {
  const c = derivationWith("<div>Figure 1: a disc.</div>");
  assert.equal(c.querySelector("svg"), null);
  assert.ok(
    warningText(c).includes("not an SVG diagram"),
    "the reviewer must be told, since the import will reject it",
  );
});

test("a record with no diagram shows no diagram section at all", () => {
  const c = derivationWith(undefined);
  assert.equal(c.textContent.includes("Diagram"), false);
});
