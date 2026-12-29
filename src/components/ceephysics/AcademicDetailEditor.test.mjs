// G12-WP1A: the post-import editor for derivations, Q & A entries and
// formulas. The behaviour worth pinning down is not "it renders" but
// what it SENDS: a staff member fixing a typo must not silently rewrite
// the record's provenance, and must not have to retype fields they did
// not touch.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { loadJsx } from "../../test-utils/loadJsx.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { act } = await import("react");

// What the fake API was asked to do, so a test can assert on the PATCH
// body rather than on rendered text.
const calls = [];
globalThis.__apiCalls = calls;

let RECORD = {};
globalThis.__setRecord = (r) => { RECORD = r; };

const stubs = {
  "next/link": `
    import React from "react";
    export default function Link({ href, children, ...rest }) {
      return React.createElement("a", { href, ...rest }, children);
    }`,
  "next/navigation": `
    export function useParams() { return { id: "7" }; }`,
  "lib/ceephysicsApi": `
    export const ceephysicsApi = {
      get: async (path) => {
        globalThis.__apiCalls.push(["GET", path, null]);
        if (path.startsWith("/admin/content-")) return [];
        return { ...globalThis.__record };
      },
      patch: async (path, body) => {
        globalThis.__apiCalls.push(["PATCH", path, body]);
        globalThis.__record = { ...globalThis.__record, ...body };
        return { ...globalThis.__record };
      },
    };
    export const ceephysicsUploadFields = async () => ({});`,
  // Pulls in @/lib/graphPlot -> ./safeMathEval, which the loader cannot
  // resolve; the block preview is not what these tests are about.
  "components/ceephysics/ExplanationPreview": `
    import React from "react";
    export default function ExplanationPreview() { return React.createElement("div", null, "blocks-preview"); }`,
};

const { default: AcademicDetailEditor } = await loadJsx(
  "components/ceephysics/AcademicDetailEditor.js",
  { stubs },
);

const DERIVATION = {
  id: 7,
  chapter: 27,
  status: "draft",
  order: 1,
  difficulty: "standard",
  content_origin: "ai_practice",
  source_reference: "Pilot batch 3",
  title: "Torque on a rotating disc",
  statement: "Show that $\\tau = I\\alpha$.",
  physical_principle: "Newton's second law",
  starting_equation: "F_i = m_i a_i",
  final_result: "\\tau = I\\alpha",
  assumptions: "Rigid body.",
  exam_presentation: "State, derive, conclude.",
  marks: 4,
  derivation_blocks: [{ id: "b1", type: "paragraph", order: 0, content: { text: "Step." } }],
  diagram_svg: "",
};

async function mount(record) {
  globalThis.__record = { ...record };
  calls.length = 0;
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(AcademicDetailEditor, { kindSlug: "derivations" }));
  });
  // one more tick for the record fetch to resolve
  await act(async () => {});
  return container;
}

function clickText(container, text) {
  const el = [...container.querySelectorAll("button, a")].find((b) => b.textContent.trim() === text);
  assert.ok(el, `no control labelled "${text}"`);
  return el;
}

async function click(container, text) {
  await act(async () => {
    clickText(container, text).dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  });
}

function patchBodies() {
  return calls.filter((c) => c[0] === "PATCH").map((c) => c[2]);
}

test("it loads the record from the kind's own endpoint", async () => {
  await mount(DERIVATION);
  assert.ok(calls.some((c) => c[0] === "GET" && c[1] === "/admin/grade12/derivations/7/"));
});

test("every editable field is shown with its current value", async () => {
  const c = await mount(DERIVATION);
  const values = [...c.querySelectorAll("input, textarea")].map((el) => el.value);
  for (const expected of [
    DERIVATION.title,
    DERIVATION.statement,
    DERIVATION.physical_principle,
    DERIVATION.starting_equation,
    DERIVATION.final_result,
  ]) {
    assert.ok(values.includes(expected), `missing field value: ${expected}`);
  }
});

test("saving content never rewrites provenance", async () => {
  // The whole point: correcting a typo says nothing about where the
  // record came from. If content_origin or source_reference ever appear
  // in a PATCH body, the badges stop meaning anything.
  const c = await mount(DERIVATION);
  await click(c, "Save");
  const bodies = patchBodies();
  assert.equal(bodies.length, 1);
  for (const key of ["content_origin", "source_reference"]) {
    assert.ok(!(key in bodies[0]), `${key} must not be sent`);
  }
  assert.equal(bodies[0].title, DERIVATION.title);
});

test("an edited field is sent, and the untouched ones keep their values", async () => {
  const c = await mount(DERIVATION);
  const titleInput = [...c.querySelectorAll("input")].find((el) => el.value === DERIVATION.title);
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
    setter.call(titleInput, "Corrected title");
    titleInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  await click(c, "Save");
  const body = patchBodies()[0];
  assert.equal(body.title, "Corrected title");
  assert.equal(body.final_result, DERIVATION.final_result);
});

test("an emptied number is sent as null, not an empty string", async () => {
  // DRF rejects "" for an integer field; a staff member clearing Marks
  // would otherwise get an unexplained 400.
  const c = await mount(DERIVATION);
  const marks = [...c.querySelectorAll("input")].find((el) => el.type === "number");
  assert.ok(marks, "no Marks input");
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
    setter.call(marks, "");
    marks.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  await click(c, "Save");
  assert.equal(patchBodies()[0].marks, null);
});

test("publishing is blocked until the readiness checks pass", async () => {
  const c = await mount({ ...DERIVATION, final_result: "", derivation_blocks: [] });
  await click(c, "Review");
  assert.equal(clickText(c, "Publish").disabled, true);
  assert.ok(c.textContent.includes("Complete every item above before publishing"));
});

test("a complete draft can be published, and sends only the status", async () => {
  const c = await mount(DERIVATION);
  await click(c, "Review");
  assert.equal(clickText(c, "Publish").disabled, false);
  await click(c, "Publish");
  assert.deepEqual(patchBodies()[0], { status: "published" });
});

test("a published record offers unpublish instead", async () => {
  const c = await mount({ ...DERIVATION, status: "published" });
  await click(c, "Review");
  await click(c, "Unpublish (back to draft)");
  assert.deepEqual(patchBodies()[0], { status: "draft" });
});

test("provenance is displayed on the review tab but has no input", async () => {
  const c = await mount(DERIVATION);
  await click(c, "Review");
  assert.ok(c.textContent.includes("ai_practice"));
  assert.ok(c.textContent.includes("Pilot batch 3"));
  const inputs = [...c.querySelectorAll("input, textarea, select")].map((el) => el.value);
  assert.ok(!inputs.includes("ai_practice"), "provenance must not be editable");
});

test("content blocks are edited as JSON and rejected when malformed", async () => {
  const c = await mount(DERIVATION);
  await click(c, "Answer blocks");
  const area = [...c.querySelectorAll("textarea")][0];
  assert.ok(area.value.includes('"paragraph"'), "existing blocks should be loaded");
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set;
    setter.call(area, "{ not json");
    area.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  await click(c, "Save");
  assert.equal(patchBodies().length, 0, "malformed JSON must not be sent");
  assert.ok(c.textContent.includes("Must be valid JSON"));
});

test("a diagram that is not an SVG is called out before saving", async () => {
  const c = await mount({ ...DERIVATION, diagram_svg: "<div>figure</div>" });
  await click(c, "Diagram");
  assert.ok(c.textContent.includes("no <svg> element"));
});

test("the tab set follows the kind: a formula has no diagram or blocks tab", async () => {
  const { default: Editor } = await loadJsx("components/ceephysics/AcademicDetailEditor.js", { stubs });
  globalThis.__record = {
    id: 7, chapter: 27, status: "draft", order: 1, difficulty: "standard",
    content_origin: "source_derived", name: "Torque", expression_latex: "\\tau = I\\alpha",
    si_unit: "N\\,m", dimensional_formula: "[M L^{2} T^{-2}]", conditions: "Rigid body.",
    symbols: [], constants: [],
  };
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(React.createElement(Editor, { kindSlug: "formulas" })); });
  await act(async () => {});
  const labels = [...container.querySelectorAll("button")].map((b) => b.textContent.trim());
  assert.ok(labels.includes("Symbols"), "a formula edits its symbols list");
  assert.ok(labels.includes("Constants"));
  assert.ok(!labels.includes("Diagram"), "a formula has no diagram field");
  assert.ok(!labels.includes("Answer blocks"), "a formula has no content blocks");
});
