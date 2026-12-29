"use client";

import MathFieldPreview from "@/components/ceephysics/MathFieldPreview";
import ExplanationPreview from "@/components/ceephysics/ExplanationPreview";
import { sanitizeSvg } from "@/lib/contentBlocks";

/**
 * G12-5B (Phase 5B, 2026-12-29): the rendered-mathematics panel for one
 * staged row, shown before the import is confirmed.
 *
 * Read-only by design: it displays `row.raw` and never writes to it, so
 * the raw JSON and the payload sent to the confirm endpoint are both
 * untouched by previewing. Correcting a record still happens only through
 * the existing "Correct this record" editor below.
 */
export default function AcademicRowPreview({ kind, raw }) {
  const symbols = kind.symbolsField ? raw[kind.symbolsField] : null;
  const constants = kind.constantsField ? raw[kind.constantsField] : null;
  const blocks = kind.blocksField ? raw[kind.blocksField] : null;
  // G12-5C: `diagram_svg` is a top-level field, not a content block, so
  // the blocks preview below never covered it. Without this an author
  // reviewing a staged record saw no sign of the diagram at all.
  const diagram = typeof raw.diagram_svg === "string" ? raw.diagram_svg.trim() : "";
  const diagramIsSvg = diagram.toLowerCase().includes("<svg");

  return (
    <div className="mt-2 flex flex-col gap-3 rounded-lg border border-[var(--color-border)] p-3">
      {(kind.mathFields || []).map((f) => (
        <MathFieldPreview key={f.key} label={f.label} value={raw[f.key]} mode={f.mode} />
      ))}

      {Array.isArray(symbols) && symbols.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Symbols</p>
          <div className="flex flex-col gap-2">
            {symbols.map((s, i) => (
              <div key={i} className="grid grid-cols-1 gap-1 border-l-2 border-[var(--color-border)] pl-2 sm:grid-cols-3">
                <MathFieldPreview label="Symbol" value={s?.symbol} mode="inline" />
                <MathFieldPreview label="Meaning" value={s?.meaning} mode="prose" />
                <MathFieldPreview label="Unit" value={s?.unit} mode="inline" />
              </div>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(constants) && constants.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Constants</p>
          <div className="flex flex-col gap-2">
            {constants.map((c, i) => (
              <div key={i} className="grid grid-cols-1 gap-1 border-l-2 border-[var(--color-border)] pl-2 sm:grid-cols-3">
                <MathFieldPreview label="Symbol" value={c?.symbol} mode="inline" />
                <MathFieldPreview label="Value" value={c?.value == null ? "" : String(c.value)} mode="inline" />
                <MathFieldPreview label="Unit" value={c?.unit} mode="inline" />
              </div>
            ))}
          </div>
        </div>
      )}

      {diagram && (
        <div className="flex flex-col gap-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Diagram</p>
          {diagramIsSvg ? (
            // sanitizeSvg mirrors the backend's own sanitizer, so the
            // preview shows what will actually be stored -- not the raw
            // upload. max-h-80 matches the student renderer's own cap
            // (MathText.tsx), so a near-square diagram cannot run away
            // down the page here either.
            <div
              className="flex justify-center rounded-lg bg-[var(--color-surface-muted)] p-2 [&_svg]:h-auto [&_svg]:max-h-80 [&_svg]:max-w-full [&_svg]:w-auto"
              dangerouslySetInnerHTML={{ __html: sanitizeSvg(diagram) }}
            />
          ) : (
            <p className="rounded-lg bg-rose-50 px-2 py-1.5 text-[10px] font-semibold text-rose-700">
              ⚠ This is not an SVG diagram — it has no &lt;svg&gt; element, and the import will reject it.
            </p>
          )}
        </div>
      )}

      {Array.isArray(blocks) && blocks.length > 0 && (
        // The same read-only block renderer the Numerical import, the
        // Explanation Builder and the Review Queue already use, so there
        // is exactly one block preview in this app rather than four.
        <ExplanationPreview blocks={blocks} title="Student preview (content blocks)" />
      )}
    </div>
  );
}
