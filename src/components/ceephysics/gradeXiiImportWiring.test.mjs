/**
 * G12-5B (Phase 5B, 2026-12-29): guards the wiring of the four Grade-XII
 * import flows.
 *
 * MathFieldPreview.test.mjs proves the rendering itself works. This file
 * proves each flow is actually wired to it and sends provenance, because
 * both defects this phase fixed were wiring defects that rendered or
 * posted nothing while looking entirely correct in review:
 *
 *   1. AcademicBulkImport and AcademicContentManager passed `text=` to
 *      MixedMathText, which reads `html=`. The prop was undefined, the
 *      component's own `if (!html) return null` fired, and every heading
 *      in both screens rendered as nothing at all.
 *   2. NumericalBulkImport and BulkImportMcq never sent content_origin,
 *      so the backend's "source_derived" default silently applied to
 *      every batch -- including AI-generated ones.
 *
 * Source-level assertions on purpose: a DOM test cannot distinguish "the
 * value was empty" from "the prop name was wrong", and cannot see what a
 * multipart upload body contains without a live server.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ORIGIN_CAPABLE_DESTINATIONS, supportsContentOrigin } from "./importDestinations.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, "..", "..");

const read = (rel) => readFileSync(join(SRC, rel), "utf8");

const FLOWS = {
  "AcademicBulkImport.js": "components/ceephysics/AcademicBulkImport.js",
  "AcademicContentManager.js": "components/ceephysics/AcademicContentManager.js",
  "NumericalBulkImport.js": "components/ceephysics/NumericalBulkImport.js",
  "BulkImportMcq.js": "components/ceephysics/BulkImportMcq.js",
};

// The flows that upload a file and must therefore declare provenance.
const UPLOADING_FLOWS = ["AcademicBulkImport.js", "NumericalBulkImport.js", "BulkImportMcq.js"];

test("no component passes `text=` to MixedMathText, which reads `html=`", () => {
  for (const [name, rel] of Object.entries(FLOWS)) {
    const source = read(rel);
    const bad = source.match(/<MixedMathText[^>]*\stext=/g) || [];
    assert.deepEqual(bad, [], `${name} must pass html=, not text=, to MixedMathText`);
  }
});

test("every Grade-XII import flow renders mathematics through the shared preview", () => {
  // The academic wizard renders via AcademicRowPreview, which is itself
  // built out of MathFieldPreview + ExplanationPreview.
  const expected = {
    "AcademicBulkImport.js": "AcademicRowPreview",
    "AcademicContentManager.js": "MixedMathText",
    "NumericalBulkImport.js": "MathFieldPreview",
    "BulkImportMcq.js": "MathFieldPreview",
  };
  for (const [name, componentName] of Object.entries(expected)) {
    const source = read(FLOWS[name]);
    assert.ok(source.includes(`<${componentName}`), `${name} should render <${componentName}>`);
  }
  const panel = read("components/ceephysics/AcademicRowPreview.js");
  assert.ok(panel.includes("<MathFieldPreview"), "AcademicRowPreview should render field previews");
  assert.ok(panel.includes("<ExplanationPreview"), "AcademicRowPreview should render content blocks");
});

test("content blocks are previewed with the one existing block renderer, not a new one", () => {
  for (const rel of [
    "components/ceephysics/AcademicRowPreview.js",
    "components/ceephysics/NumericalBulkImport.js",
    "components/ceephysics/BulkImportMcq.js",
  ]) {
    assert.ok(
      /from "@\/components\/ceephysics\/ExplanationPreview"/.test(read(rel)),
      `${rel} should reuse ExplanationPreview`,
    );
  }
});

test("every uploading flow sends content_origin in its parse request", () => {
  for (const name of UPLOADING_FLOWS) {
    const source = read(FLOWS[name]);
    assert.ok(
      /content_origin:\s*(supportsContentOrigin \? )?contentOrigin/.test(source),
      `${name} must put the selected origin in the upload payload, not just in local state`,
    );
    assert.ok(
      /useState\("source_derived"\)/.test(source),
      `${name} must default to source_derived, matching the backend default`,
    );
  }
});

// ---------------------------------------------------------------
// Destination scope (G12-5B follow-up): BulkImportMcq serves four
// destinations from one component, and PYQ must not offer provenance.
// ---------------------------------------------------------------

test("QBank, lecture and QAD offer the content-origin selector; PYQ does not", () => {
  assert.equal(supportsContentOrigin("qbank"), true);
  assert.equal(supportsContentOrigin("lecture"), true);
  assert.equal(supportsContentOrigin("qad"), true);
  assert.equal(supportsContentOrigin("pyq"), false, "a PYQ exam year holds authentic past questions");
});

test("an unknown destination does not offer the selector", () => {
  // Not offering it is the safe default: the parse endpoint then applies
  // its own source_derived.
  assert.equal(supportsContentOrigin(undefined), false);
  assert.equal(supportsContentOrigin(""), false);
  assert.equal(supportsContentOrigin("something_new"), false);
});

test("PYQ is not in the capable set at all", () => {
  assert.equal(ORIGIN_CAPABLE_DESTINATIONS.has("pyq"), false);
  assert.deepEqual([...ORIGIN_CAPABLE_DESTINATIONS].sort(), ["lecture", "qad", "qbank"]);
});

test("BulkImportMcq gates both the selector and the payload on that one flag", () => {
  const source = read(FLOWS["BulkImportMcq.js"]);
  assert.ok(
    /from "@\/components\/ceephysics\/importDestinations"/.test(source),
    "the capability rule should come from the shared module, not a second inline copy",
  );
  assert.ok(
    /\{supportsContentOrigin && \(/.test(source),
    "the selector must be rendered conditionally",
  );
  assert.ok(
    /content_origin: supportsContentOrigin \? contentOrigin : undefined/.test(source),
    "an unsupported destination must send no content_origin key at all, so the backend default applies",
  );
});

test("no import flow offers verified_neb as a selectable origin", () => {
  for (const name of UPLOADING_FLOWS) {
    // Deliberately matches a selectable <option>, not any mention: these
    // files explain in a comment why verified_neb is absent, and that
    // comment is the opposite of the defect being guarded against.
    assert.equal(
      /<option value="verified_neb"/.test(read(FLOWS[name])),
      false,
      `${name} must not offer verified_neb -- only an administrator sets it, one record at a time`,
    );
  }
});

test("both allowed origins are offered, and only those two", () => {
  for (const name of UPLOADING_FLOWS) {
    const source = read(FLOWS[name]);
    const values = [...source.matchAll(/<option value="([a-z_]+)">/g)].map((m) => m[1]);
    const origins = values.filter((v) => v === "source_derived" || v === "ai_practice");
    assert.deepEqual(
      [...new Set(origins)].sort(),
      ["ai_practice", "source_derived"],
      `${name} should offer exactly source_derived and ai_practice`,
    );
  }
});

test("the provenance badge is shown on both Numerical screens and the academic list", () => {
  for (const rel of [
    "components/ceephysics/NumericalsTable.js",
    "components/ceephysics/AcademicContentManager.js",
    "app/ceephysics/grade12/numericals/[id]/page.jsx",
  ]) {
    const source = read(rel);
    assert.ok(source.includes("<OriginBadge"), `${rel} should render <OriginBadge>`);
    assert.ok(
      source.includes('from "@/components/ceephysics/OriginBadge"'),
      `${rel} should use the one shared badge, not a local copy`,
    );
  }
});
