/**
 * G12-5B follow-up (2026-12-29): which destinations offer the academic
 * content-origin selector.
 *
 * This is a deliberate product decision, not a reflection of what the
 * backend can store. bulk_import.commit_batch sets
 * `content_origin=batch.content_origin` on the Question it creates in
 * every one of the four branches, PYQ included -- so leaving PYQ out is a
 * choice about what staff should be offered, not a limitation.
 *
 * PYQ is excluded because a Physics PYQ exam year holds authentic past
 * examination questions. Letting a whole uploaded batch be labelled
 * AI-generated practice against a real exam year invites exactly the
 * mislabelling this provenance work exists to prevent, and the owner's
 * instruction is explicit that PYQ provenance stays with its existing
 * verification/source-reference handling rather than this selector.
 *
 * Consequence, stated plainly because it matters: a PYQ upload sends no
 * content_origin at all, so the parse endpoint applies its own
 * 'source_derived' default -- byte-for-byte the behaviour PYQ had before
 * this selector existed.
 *
 * Lecture practice sets and QAD sets are included: both hold practice
 * material of the same kind as a QBank chapter, and both persist the
 * field.
 */
export const ORIGIN_CAPABLE_DESTINATIONS = new Set(['qbank', 'lecture', 'qad']);

/** True when a bulk MCQ import into `destination` should offer the
 * academic content-origin selector. An unknown destination answers
 * false: not offering the control is the safe default, since the parse
 * endpoint then applies its own 'source_derived'. */
export function supportsContentOrigin(destination) {
  return ORIGIN_CAPABLE_DESTINATIONS.has(destination);
}
