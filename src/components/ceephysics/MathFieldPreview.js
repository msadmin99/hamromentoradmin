"use client";

import { useMemo } from "react";
import katex from "katex";
import LatexPreview from "@/components/LatexPreview";
import MixedMathText from "@/components/ceephysics/MixedMathText";

/**
 * G12-5B (Phase 5B, 2026-12-29): a read-only preview of ONE mathematical
 * field of a staged import row, shown before the import is confirmed.
 *
 * WHY
 * ---
 * The Phase 4 device review found four of six pilot formulas had shipped
 * "[M L^2 T^-2]" instead of "[M L^2 T^{-2}]". That is valid, correctly
 * balanced LaTeX -- KaTeX renders it happily as a raised minus sign with
 * a full-size 2 beside it -- so no validator in the import path could
 * see it. The only thing that catches it is a human looking at rendered
 * output, and until now the Derivation/Formula/Q&A review step rendered
 * none. This component is that rendered output.
 *
 * NOT A SECOND RENDERER
 * ---------------------
 * Rendering is delegated entirely to the two components this app already
 * has, unchanged:
 *   - LatexPreview (katex.renderToString) for a field that IS one bare
 *     LaTeX expression, e.g. expression_latex, final_result;
 *   - MixedMathText (katex auto-render) for prose carrying inline
 *     $...$ / $$...$$ segments, e.g. statement, conditions.
 * The only direct katex call here is a *probe*, never a render: the same
 * string is parsed with throwOnError:true purely to find out whether the
 * app could render it, because both display components deliberately use
 * throwOnError:false so one bad expression can never blank a whole row.
 * Note that LatexPreview is a shared component, used by DrGutka's side of
 * this repository too -- it is consumed here exactly as-is and not edited.
 *
 * READ-ONLY, AND NON-DESTRUCTIVE
 * ------------------------------
 * Nothing here mutates `value`. The raw source is displayed verbatim
 * beside the rendered form, so a reviewer can always see what is actually
 * in the file as well as what a student would see.
 *
 * `mode`:
 *   "bare"   -- a dedicated LaTeX field with no $; the app wraps it in
 *               $$...$$, so preview it as display maths.
 *   "inline" -- same, but the app wraps it in single $...$ (si_unit,
 *               dimensional_formula, a symbol or its unit).
 *   "prose"  -- ordinary text that may contain $...$ segments.
 */

// Same delimiter set and precedence as MixedMathText and the mobile
// MathText.tsx: $$ before $, so a display span is never read as two
// inline ones.
const MATH_SPAN = /(?<!\\)\$\$([\s\S]+?)(?<!\\)\$\$|(?<!\\)\$([\s\S]+?)(?<!\\)\$/g;

// Mirrors tools/validate_academic_json.py in the ceephysics repository,
// deliberately with the same narrow patterns: ^- / ^+ always, and ^ plus
// two digits, but never ^ plus letters -- "x^2y" legitimately means
// (x^2)y, and a warning that cries wolf gets ignored.
const UNBRACED_SIGNED = /(?<!\\)([\^_])([-+])(\S)/g;
const UNBRACED_DIGITS = /(?<!\\)([\^_])(\d\d)/g;

function mathSegments(value, mode) {
  if (mode !== "prose") return [{ latex: value, display: mode === "bare" }];
  const segments = [];
  for (const match of value.matchAll(MATH_SPAN)) {
    if (match[1] !== undefined) segments.push({ latex: match[1], display: true });
    else if (match[2] !== undefined) segments.push({ latex: match[2], display: false });
  }
  return segments;
}

function unbracedWarnings(value) {
  const warnings = [];
  for (const [, marker, sign, next] of value.matchAll(UNBRACED_SIGNED)) {
    warnings.push(
      `"${marker}${sign}${next}" is not braced, so only "${sign}" is raised and "${next}" prints beside it at full size — write "${marker}{${sign}${next}}".`,
    );
  }
  for (const [, marker, digits] of value.matchAll(UNBRACED_DIGITS)) {
    warnings.push(
      `"${marker}${digits}" is not braced, so it reads as "${marker}${digits[0]}" followed by a separate "${digits.slice(1)}" — write "${marker}{${digits}}".`,
    );
  }
  return warnings;
}

export default function MathFieldPreview({ label, value, mode = "prose", className = "" }) {
  const text = typeof value === "string" ? value : "";

  const { renderErrors, notices } = useMemo(() => {
    if (!text.trim()) return { renderErrors: [], notices: [] };

    const errors = [];
    for (const { latex, display } of mathSegments(text, mode)) {
      if (!latex?.trim()) continue;
      try {
        // Probe only -- the output is discarded. throwOnError:true is the
        // point: it is the one way to learn that the app's renderer has
        // no such macro (\SI, \mbox, ...) before a student sees red text.
        katex.renderToString(latex, { displayMode: display, throwOnError: true, strict: false });
      } catch (err) {
        errors.push(String(err?.message || err));
      }
    }

    const hints = unbracedWarnings(text);
    // A bare-LaTeX field must not carry $: the app adds the delimiters
    // itself, so a $ here reaches the student as a literal dollar sign.
    if (mode !== "prose" && text.includes("$")) {
      hints.unshift('This field is written as plain LaTeX — remove the "$", the app adds it itself.');
    }
    return { renderErrors: errors, notices: hints };
  }, [text, mode]);

  if (!text.trim()) return null;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{label}</p>

      {/* Rendered -- what a student would see. */}
      {mode === "prose" ? (
        <div className="overflow-x-auto rounded-lg bg-[var(--color-surface-muted)] px-3 py-2 text-sm text-[var(--color-text)]">
          <MixedMathText html={text} />
        </div>
      ) : (
        <LatexPreview value={text} displayMode={mode === "bare"} />
      )}

      {/* Raw source -- deliberately shown as well as the rendered form, so
          a reviewer can tell the two apart and see exactly what is in the
          file. This is what makes a wrong-but-renderable exponent
          findable. */}
      <code className="block overflow-x-auto whitespace-pre-wrap break-words rounded border border-dashed border-[var(--color-border)] px-2 py-1 text-[10px] text-[var(--color-text-muted)]">
        {text}
      </code>

      {renderErrors.length > 0 && (
        <div className="rounded-lg bg-rose-50 px-2 py-1.5 text-[10px] font-semibold text-rose-700">
          <p>⚠ The student app cannot render this:</p>
          <ul className="mt-0.5 list-disc pl-4 font-normal">
            {renderErrors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {notices.length > 0 && (
        <div className="rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] font-semibold text-amber-800">
          <p>Check this notation:</p>
          <ul className="mt-0.5 list-disc pl-4 font-normal">
            {notices.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
