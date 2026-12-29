/**
 * G12-5B (Phase 5B, 2026-12-29): the provenance badge now shown on the
 * Numerical list, the Numerical detail page and the academic content
 * list. Extracted from AcademicContentManager so all three use one badge
 * rather than three slightly different ones.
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
const { default: OriginBadge } = await loadJsx("components/ceephysics/OriginBadge.js");

function mount(props) {
  const container = win.document.createElement("div");
  win.document.body.appendChild(container);
  act(() => {
    createRoot(container).render(React.createElement(OriginBadge, props));
  });
  return container;
}

test("AI-generated practice content is badged", () => {
  const c = mount({ origin: "ai_practice" });
  assert.equal(c.textContent, "AI PRACTICE");
  assert.ok(
    c.querySelector("[title]")?.getAttribute("title")?.includes("not authentic examination content"),
    "the badge should explain itself on hover",
  );
});

test("administrator-verified NEB content is badged", () => {
  assert.equal(mount({ origin: "verified_neb" }).textContent, "VERIFIED NEB");
});

test("source-derived content is deliberately NOT badged", () => {
  // It is the normal state of almost every record; badging it everywhere
  // would bury the one case staff actually need to notice.
  assert.equal(mount({ origin: "source_derived" }).innerHTML, "");
});

test("a missing or unknown origin renders nothing rather than crashing", () => {
  // Matters because the badge is rendered against list rows that may come
  // from an older API response with no content_origin at all.
  assert.equal(mount({ origin: undefined }).innerHTML, "");
  assert.equal(mount({ origin: null }).innerHTML, "");
  assert.equal(mount({ origin: "something_new" }).innerHTML, "");
  assert.equal(mount({}).innerHTML, "");
});

test("the className prop is applied, so each screen can space it correctly", () => {
  assert.ok(mount({ origin: "ai_practice", className: "ml-2" }).querySelector(".ml-2"));
});
