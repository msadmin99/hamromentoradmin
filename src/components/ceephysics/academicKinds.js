/**
 * G12-7TAB (2026-12-29): one configuration table describing the three
 * new Grade-XII academic content types, so the admin list page, the
 * editor and the bulk-import wizard are each written once rather than
 * three times.
 *
 * `slug` matches the backend route segment exactly
 * (api/urls.py -> admin/grade12/<slug>/...). `itemsKey` matches the
 * top-level array name the AI authoring guide tells the model to emit.
 *
 * CEE Physics only -- this file lives under components/ceephysics/ and
 * is imported by nothing outside src/app/ceephysics/.
 */

export const ACADEMIC_KINDS = {
  derivations: {
    slug: "derivations",
    title: "Derivations",
    singular: "derivation",
    icon: "🧮",
    itemsKey: "derivations",
    blurb:
      "Mathematical proofs the NEB written paper asks for. Each derivation keeps its steps in order so a student can follow the same sequence an examiner expects.",
    // Fields shown as the row's heading and subheading in previews and lists.
    titleField: "title",
    subtitleField: "statement",
    // Fields a staged row may be corrected with, in the review screen.
    editableFields: [
      { key: "title", label: "Title", type: "text" },
      { key: "statement", label: "What is to be proved", type: "textarea", rows: 2 },
      { key: "physical_principle", label: "Physical principle", type: "text" },
      { key: "starting_equation", label: "Starting equation (bare LaTeX)", type: "text" },
      { key: "final_result", label: "Final result (bare LaTeX)", type: "text" },
      { key: "assumptions", label: "Assumptions", type: "textarea", rows: 2 },
      { key: "exam_presentation", label: "Examination presentation", type: "textarea", rows: 2 },
    ],
    // G12-5B: the fields whose mathematics is rendered in the import
    // review step and the list detail. `mode` must match how the student
    // app actually renders each one (see the Grade-XII chapter screen and
    // tools/validate_academic_json.py's own field map in the ceephysics
    // repository) -- not how the import engine validates it, which is
    // looser for physical_principle.
    mathFields: [
      { key: "statement", label: "What is to be proved", mode: "prose" },
      { key: "physical_principle", label: "Physical principle", mode: "prose" },
      { key: "starting_equation", label: "Starting equation", mode: "bare" },
      { key: "final_result", label: "Final result", mode: "bare" },
      { key: "assumptions", label: "Assumptions", mode: "prose" },
      { key: "exam_presentation", label: "Examination presentation", mode: "prose" },
    ],
    blocksField: "derivation_blocks",
    listColumns: [
      { key: "title", label: "Title" },
      { key: "marks", label: "Marks" },
      { key: "difficulty", label: "Difficulty" },
    ],
    createFields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "statement", label: "What is to be proved", type: "textarea", rows: 2, required: true },
    ],
    // G12-WP1A: what the full editor shows on top of `editableFields`,
    // which only covers the fields a staged import row can be corrected
    // with. A record that already exists has more: its blocks, its
    // diagram, and the fields the import engine fills in itself.
    detail: {
      extraFields: [{ key: "marks", label: "Marks", type: "number" }],
      blocksField: "derivation_blocks",
      diagramField: "diagram_svg",
      readyChecks: [
        { label: "What is to be proved", field: "statement" },
        { label: "Final result", field: "final_result" },
        { label: "Derivation steps", field: "derivation_blocks" },
      ],
    },
  },

  formulas: {
    slug: "formulas",
    title: "Formulas",
    singular: "formula",
    icon: "📐",
    itemsKey: "formulas",
    blurb:
      "The chapter's reference library of equations, symbols, units and constants. Expressions are written as bare LaTeX, without $ delimiters.",
    titleField: "name",
    subtitleField: "expression_latex",
    editableFields: [
      { key: "name", label: "Formula name", type: "text" },
      { key: "expression_latex", label: "Expression (bare LaTeX, no $)", type: "text" },
      { key: "si_unit", label: "SI unit", type: "text" },
      { key: "dimensional_formula", label: "Dimensional formula", type: "text" },
      { key: "conditions", label: "Conditions of applicability", type: "textarea", rows: 2 },
    ],
    // si_unit and dimensional_formula are plain-text fields to the import
    // engine but the chapter screen renders both as inline $...$ -- which
    // is exactly why the Phase 4 "[M L^2 T^-2]" defect was invisible until
    // it reached a phone. Previewed as inline LaTeX here for that reason.
    mathFields: [
      { key: "expression_latex", label: "Expression", mode: "bare" },
      { key: "si_unit", label: "SI unit", mode: "inline" },
      { key: "dimensional_formula", label: "Dimensional formula", mode: "inline" },
      { key: "conditions", label: "Conditions of applicability", mode: "prose" },
    ],
    // Rendered as a small table of its own, since each entry carries a
    // LaTeX symbol, prose meaning and a LaTeX unit.
    symbolsField: "symbols",
    constantsField: "constants",
    listColumns: [
      { key: "name", label: "Name" },
      { key: "expression_latex", label: "Expression" },
      { key: "formula_category", label: "Category" },
    ],
    createFields: [
      { key: "name", label: "Formula name", type: "text", required: true },
      { key: "expression_latex", label: "Expression (bare LaTeX, no $)", type: "text", required: true },
    ],
    detail: {
      extraFields: [{ key: "formula_category", label: "Category", type: "text" }],
      // A formula has no content blocks and no diagram; its structured
      // content is these two JSON lists instead.
      jsonFields: [
        {
          key: "symbols",
          label: "Symbols",
          hint: 'One entry per symbol, e.g. [{"symbol": "\\\\tau", "meaning": "torque", "unit": "N\\\\,m"}]. Symbol and unit are bare LaTeX.',
        },
        {
          key: "constants",
          label: "Constants",
          hint: 'Physical constants this formula needs, same shape as symbols.',
        },
      ],
      readyChecks: [
        { label: "Expression", field: "expression_latex" },
        { label: "SI unit", field: "si_unit" },
      ],
    },
  },

  "concept-questions": {
    slug: "concept-questions",
    title: "Q & A",
    singular: "Q & A entry",
    icon: "💬",
    itemsKey: "concept_questions",
    blurb:
      "Short reasoning questions — why, give reason, explain, define, distinguish, describe and application. Answer length should match the marks, not fill a page.",
    titleField: "question_text",
    subtitleField: "answer_summary",
    editableFields: [
      { key: "question_text", label: "Question", type: "textarea", rows: 2 },
      { key: "question_category", label: "Category", type: "text" },
      { key: "answer_summary", label: "One-line answer summary", type: "textarea", rows: 2 },
      { key: "expected_marks", label: "Expected marks", type: "text" },
    ],
    mathFields: [
      { key: "question_text", label: "Question", mode: "prose" },
      { key: "answer_summary", label: "One-line answer summary", mode: "prose" },
    ],
    blocksField: "answer_blocks",
    listColumns: [
      { key: "question_text", label: "Question" },
      { key: "question_category", label: "Category" },
      { key: "expected_marks", label: "Marks" },
    ],
    createFields: [
      { key: "question_text", label: "Question", type: "textarea", rows: 2, required: true },
      {
        key: "question_category",
        label: "Category",
        type: "select",
        required: true,
        options: [
          { value: "why", label: "Why question" },
          { value: "give_reason", label: "Give reason" },
          { value: "explain", label: "Explain" },
          { value: "define", label: "Define" },
          { value: "distinguish", label: "Distinguish between" },
          { value: "describe", label: "Describe" },
          { value: "application", label: "Application" },
        ],
      },
    ],
    detail: {
      extraFields: [{ key: "neb_year", label: "NEB year (if from a past paper)", type: "text" }],
      blocksField: "answer_blocks",
      diagramField: "diagram_svg",
      readyChecks: [
        { label: "Question", field: "question_text" },
        { label: "Answer summary", field: "answer_summary" },
        { label: "Answer blocks", field: "answer_blocks" },
      ],
    },
  },
};

export function academicKind(slug) {
  const kind = ACADEMIC_KINDS[slug];
  if (!kind) throw new Error(`Unknown academic content kind "${slug}".`);
  return kind;
}
