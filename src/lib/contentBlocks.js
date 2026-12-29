// Academic Content Studio (ACS-04, 2026-12-06): the admin-side mirror
// of backend/qbank/content_blocks.py's BLOCK_TYPES/DEPTH_MODES. Kept
// as a flat, hand-synced list rather than fetched from the API, same
// reasoning as DEPTH_MODES below -- this registry changes rarely and
// a hand-sync keeps the Explanation Builder usable offline/during a
// backend outage. If the two ever drift, the backend's own envelope
// validation (qbank.content_blocks.validate_content_blocks) is the
// real source of truth and will reject anything this file gets wrong.

// Each type maps to an editor "kind" (how the Explanation Builder
// renders its content field) -- see ExplanationBuilder.js's FIELD_KIND
// dispatch. Grouped by the master prompt's own section 6 categories
// for the "add block" type picker.
export const BLOCK_CATEGORIES = [
  {
    label: "Foundational",
    types: [
      ["heading", "text"], ["paragraph", "text"], ["rich_text", "text"],
      ["bullet_list", "list"], ["numbered_list", "list"], ["definition", "text"],
      ["core_concept", "text"], ["must_know_points", "list"], ["important_facts", "list"],
    ],
  },
  {
    label: "Mathematical",
    types: [
      ["inline_equation", "latex"], ["display_equation", "latex"], ["derivation", "latex"],
      ["step_calculation", "latex"], ["formula_collection", "latex"],
      ["numerical_substitution", "latex"], ["final_result", "latex"],
      ["units_dimensional_analysis", "text"],
    ],
  },
  {
    label: "Visual",
    types: [
      ["svg_diagram", "svg"], ["raster_image", "image"], ["labelled_illustration", "svg"],
      ["graph", "graph"], ["comparison_table", "table"], ["figure_caption", "text"],
      ["diagram_set", "svg"], ["diagram_annotation", "text"],
    ],
  },
  {
    label: "Academic explanation",
    types: [
      ["correct_answer", "text"], ["detailed_explanation", "text"], ["option_analysis", "option_analysis"],
      ["alternative_solution", "text"], ["shortcut_method", "text"], ["common_mistakes", "list"],
      ["confusion_corner", "text"], ["exam_pearl", "text"], ["practical_application", "text"],
      ["assumptions_limitations", "list"], ["rapid_revision", "list"], ["concept_check", "text"],
    ],
  },
  {
    label: "Interactive (registry not built yet — caption only)",
    types: [
      ["interactive_graph", "deferred"], ["adjustable_diagram", "deferred"], ["progressive_reveal", "deferred"],
      ["physics_simulation", "deferred"], ["interactive_demo", "deferred"], ["animation", "deferred"],
    ],
  },
];

export const BLOCK_KIND_BY_TYPE = Object.fromEntries(
  BLOCK_CATEGORIES.flatMap((cat) => cat.types)
);

// Faculty-friendly block names (Additional Screenshot-Based
// Corrections, 2026-12-09): the Explanation Builder used to show
// these raw snake_case schema identifiers directly to faculty authors
// (e.g. "display_equation", "svg_diagram", "physics_simulation").
// This is purely a display-label map -- every internal id above, the
// backend envelope schema, and every stored block's `type` field are
// completely unchanged; only what's rendered in the "Add block" menu
// and each block's own header badge changes.
export const BLOCK_TYPE_LABELS = {
  heading: "Heading", paragraph: "Text", rich_text: "Formatted Text",
  bullet_list: "Bullet List", numbered_list: "Numbered List", definition: "Definition",
  core_concept: "Core Concept", must_know_points: "Must-Know Points", important_facts: "Important Facts",
  inline_equation: "Inline Equation", display_equation: "Equation", derivation: "Derivation",
  step_calculation: "Step Calculation", formula_collection: "Formula Collection",
  numerical_substitution: "Numerical Calculation", final_result: "Final Answer",
  units_dimensional_analysis: "Units & Dimensions",
  svg_diagram: "Scientific Diagram", raster_image: "Image", labelled_illustration: "Labelled Illustration",
  graph: "Graph", comparison_table: "Table", figure_caption: "Figure Caption",
  diagram_set: "Diagram Set", diagram_annotation: "Diagram Annotation",
  correct_answer: "Correct Answer", detailed_explanation: "Detailed Explanation",
  option_analysis: "Option-by-Option Analysis", alternative_solution: "Alternative Solution",
  shortcut_method: "Shortcut Method", common_mistakes: "Common Mistakes",
  confusion_corner: "Confusion Corner", exam_pearl: "Exam Tip", practical_application: "Practical Application",
  assumptions_limitations: "Assumptions & Limitations", rapid_revision: "Rapid Revision", concept_check: "Concept Check",
  interactive_graph: "Interactive Graph", adjustable_diagram: "Adjustable Diagram",
  progressive_reveal: "Progressive Reveal", physics_simulation: "Interactive Simulation",
  interactive_demo: "Interactive Demo", animation: "Animation",
};

export const DEPTH_MODES = [
  { key: "quick_revision", label: "Quick Revision" },
  { key: "detailed_learning", label: "Detailed Learning" },
  { key: "deep_learning", label: "Deep Learning" },
];

let counter = 0;
export function newBlockId() {
  counter += 1;
  return `b${Date.now().toString(36)}${counter}`;
}

export function defaultContentFor(kind) {
  switch (kind) {
    case "list":
      return { items: [] };
    case "latex":
      return { latex: "" };
    case "svg":
      return { svg: "" };
    case "image":
      return { url: "", alt_text: "" };
    case "graph":
      return { equation: "", notes: "" };
    case "table":
      return { headers: [], rows: [] };
    case "option_analysis":
      return { options: [] };
    case "deferred":
      return {};
    default:
      return { text: "" };
  }
}

export function makeBlock(type, question) {
  const kind = BLOCK_KIND_BY_TYPE[type] || "text";
  let content = defaultContentFor(kind);
  if (kind === "option_analysis" && question?.options?.length) {
    content = {
      options: question.options.map((o) => ({ option_text: o.text, is_correct: o.is_correct, text: "" })),
    };
  }
  return {
    id: newBlockId(),
    type,
    version: 1,
    order: 0,
    content,
    depth: null,
    caption: "",
  };
}

// Minimal allow-list sanitizer for admin-authored SVG preview --
// strips script/event-handler/foreignObject/anchor-navigation vectors
// before ever injecting into the DOM, even though only staff author
// this today. Not a substitute for server-side sanitization before any
// future student-facing publish path -- that's the Explanation
// Builder's own later "publish" step to add, not this preview.
//
// CP-QB05: an <a href="javascript:...">-wrapped shape executes its
// script on tap, confirmed on a real device -- a WebView's navigation
// guard doesn't catch an in-page javascript: anchor click (no frame
// navigation actually happens). SVG diagrams never need a clickable
// link, so every <a> tag is stripped outright.
//
// G12-5C: every rule above is about script execution, and none of them
// stopped an SVG from *fetching* something. An <image
// href="https://host/x.png"> survived all three sanitizers into storage
// and was then fetched by the student's WebView, disclosing their IP
// and the time they opened the lecture to that host. A diagram is
// static geometry, so a reference may point inside the document
// (`#marker-id`) and nowhere else:
//
//   - href / xlink:href / src that is not a bare `#fragment` is removed
//     (covers <image>, <use>, <feImage>, and data: URIs).
//   - url(...) that is not a `#fragment` becomes `none`, so no external
//     paint server, filter or mask can fetch either.
//   - <style> blocks are removed: CSS reaches the network via @import
//     as well as url(), and regex cannot safely parse CSS.
//
// This file is CEE Physics-only (its sole importers are under
// src/components/ceephysics and src/app/ceephysics); DrGutka has no
// counterpart and no importer. Keep in step with the backend's
// qbank/content_blocks.py sanitize_svg and mobile's sanitizeSvg.ts --
// those two are what actually protect a student; this copy keeps the
// admin preview honest about what will be stored.
export function sanitizeSvg(raw) {
  if (!raw) return "";
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<\/?a(?:\s[^>]*)?>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/\s(?:xlink:href|href|src)\s*=\s*"(?!#)[^"]*"/gi, "")
    .replace(/\s(?:xlink:href|href|src)\s*=\s*'(?!#)[^']*'/gi, "")
    .replace(/\s(?:xlink:href|href|src)\s*=\s*(?!["'])(?!#)[^\s>]+/gi, "")
    .replace(/url\(\s*(?!['"]?#)[^)]*\)/gi, "none");
}
