"use client";

import { useMemo, useState } from "react";
import LatexPreview from "@/components/LatexPreview";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { buildGraphSvg } from "@/lib/graphPlot";
import { BLOCK_KIND_BY_TYPE, DEPTH_MODES, sanitizeSvg } from "@/lib/contentBlocks";
import { academicColors } from "@/lib/academicColors";

// One reusable, read-only explanation renderer (Additional
// Screenshot-Based Corrections + persistent-preview sections,
// 2026-12-09) -- previously each of the Explanation Builder's own
// live preview pane AND the Review Queue duplicated this rendering
// (the owner's own "redundant triple-preview" complaint, counting the
// Review Queue's embedded full builder as a second copy of the same
// content). Now there is exactly one renderer: the Explanation
// Builder's editor uses it for its own live preview, and the Review
// Queue's "Academic Review" mode uses it as the *entire* content view
// -- no raw block editor in that mode, per the owner's own explicit
// "review-first" instruction.

/** Which key of `content` each kind actually reads. */
const KIND_CONTENT_KEY = {
  text: "text", list: "items", latex: "latex", svg: "svg", table: "rows",
  image: "url", option_analysis: "options", physics_simulation: "component_id",
};

/**
 * G12-7TAB audit, 2026-12-31: 100 authored blocks store their content
 * under a different key than their type's declared kind -- prose in
 * `text` under list-kind types (assumptions_limitations, common_mistakes,
 * important_facts), LaTeX under text-kind core_concept, prose under
 * latex-kind final_result. Dispatching on the declared kind alone made
 * the list branch below read a missing `items` and render an empty <ul>,
 * so a reviewer saw a blank section where a paragraph should be -- which
 * is how this slipped through academic review in the first place.
 * Mirrors effectiveKind() in ContentBlockRenderer.tsx; keep the two in
 * step, same as the sanitizer and the latex/final_result rules above.
 */
function effectiveKind(declared, content) {
  const key = KIND_CONTENT_KEY[declared];
  if (!key || content?.[key] !== undefined) return declared;
  const found = Object.entries(KIND_CONTENT_KEY)
    .find(([, candidate]) => content?.[candidate] !== undefined);
  return found ? found[0] : declared;
}

export function ExplanationBlockPreview({ block }) {
  const c = block.content || {};
  const kind = effectiveKind(BLOCK_KIND_BY_TYPE[block.type] || "text", c);
  switch (kind) {
    case "list":
      return (
        <ul className="list-disc space-y-0.5 pl-5" style={{ color: academicColors.text }}>
          {(c.items || []).map((it, i) => <MixedMathText key={i} as="li" html={it} />)}
        </ul>
      );
    case "latex": {
      // QB-051/104: matches the Android renderer's own rule exactly --
      // only inline_equation is inline, every other latex-kind type is
      // display math. See ContentBlockRenderer.tsx's latexHtml().
      const preview = <LatexPreview value={c.latex} displayMode={block.type !== "inline_equation"} />;
      // QB-083-090 §8 (CP-QB03A): real parity gap found and fixed here --
      // this preview previously gave final_result no special treatment
      // at all, while ContentBlockRenderer.tsx's finalResultWrap gives it
      // a quiet green-tinted highlight box on Android. Same treatment now.
      if (block.type !== "final_result") return preview;
      return (
        <div
          className="rounded-lg border-l-[3px] px-2.5 py-1.5"
          style={{ backgroundColor: academicColors.correctTint, borderLeftColor: academicColors.correct }}
        >
          {preview}
        </div>
      );
    }
    case "svg":
      // 2026-12-20 (AI-authored Numerical diagrams exposed this): a
      // near-square viewBox scaled to this card's full width renders
      // just as tall -- max-w-full alone let one diagram fill several
      // screens of vertical space. max-h-80 caps it on both axes.
      return c.svg ? (
        <div
          className="flex justify-center rounded-lg bg-[var(--color-surface-muted)] p-2 [&_svg]:h-auto [&_svg]:max-w-full [&_svg]:max-h-80 [&_svg]:w-auto"
          dangerouslySetInnerHTML={{ __html: sanitizeSvg(c.svg) }}
        />
      ) : null;
    case "image":
      return c.url ? <img src={c.url} alt={c.alt_text || ""} className="max-h-56 rounded-lg" /> : null;
    case "graph": {
      const svg = c.equation ? buildGraphSvg({ equation: c.equation, x_min: c.x_min, x_max: c.x_max }) : null;
      if (svg) return <div dangerouslySetInnerHTML={{ __html: svg }} />;
      return <p className="italic text-[var(--color-text-muted)]">[graph: {c.equation || "no equation set"}]</p>;
    }
    case "table":
      // QB-083-090 §8: border color matches ContentBlockRenderer.tsx's
      // tableHtml() cellStyle exactly (academicColors.border), instead
      // of this app's own unrelated --color-border token.
      return (
        <table className="w-full border-collapse text-xs" style={{ color: academicColors.text }}>
          <thead><tr>{(c.headers || []).map((h, i) => <th key={i} className="p-1 text-left" style={{ border: `1px solid ${academicColors.border}` }}>{h}</th>)}</tr></thead>
          <tbody>
            {(c.rows || []).map((row, ri) => (
              <tr key={ri}>{row.map((cell, ci) => <td key={ci} className="p-1" style={{ border: `1px solid ${academicColors.border}` }}>{cell}</td>)}</tr>
            ))}
          </tbody>
        </table>
      );
    case "option_analysis":
      // QB-083-090 §8: the real renderer's correct-option color is
      // academicColors.correct, not this app's own brand-green token --
      // same fix as the latex/final_result case above.
      return (
        <div className="flex flex-col gap-1">
          {(c.options || []).map((o, i) => (
            <p key={i} className="flex flex-wrap items-start gap-1 text-sm" style={{ color: academicColors.text }}>
              <MixedMathText html={o.option_text} style={o.is_correct ? { fontWeight: 600, color: academicColors.correct } : undefined} />
              {o.text ? <MixedMathText html={`— ${o.text}`} /> : null}
            </p>
          ))}
        </div>
      );
    case "deferred":
      if (block.type === "physics_simulation" && c.component_id) {
        return (
          <div className="rounded-lg border border-dashed border-[var(--color-border)] p-2 text-xs text-[var(--color-text-muted)]">
            {block.caption && <p className="mb-1 font-medium text-[var(--color-text)]">{block.caption}</p>}
            <p>📱 Interactive: {c.component_id} ({Object.entries(c.params || {}).map(([k, v]) => `${k}=${v}`).join(", ") || "default params"})</p>
          </div>
        );
      }
      return <p className="italic text-[var(--color-text-muted)]">[{block.type}: {block.caption || "not yet authored"}]</p>;
    default:
      return <MixedMathText as="p" style={{ color: academicColors.text }} html={c.text || ""} />;
  }
}

export default function ExplanationPreview({ blocks, title = "Student preview", sticky = false, depth: controlledDepth, onDepthChange }) {
  const [localDepth, setLocalDepth] = useState("detailed_learning");
  const [dark, setDark] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const depth = controlledDepth ?? localDepth;
  const setDepth = onDepthChange ?? setLocalDepth;

  const visibleBlocks = useMemo(
    () => (blocks || []).filter((b) => !b.depth || b.depth.includes(depth)),
    [blocks, depth],
  );

  return (
    <div className={`flex flex-col gap-2 ${sticky ? "lg:sticky lg:top-4 lg:self-start" : ""} ${fullscreen ? "fixed inset-0 z-50 bg-[var(--color-surface)] p-4 sm:p-6" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
        <div className="flex items-center gap-1.5">
          <select className="hm-input w-auto text-xs" value={depth} onChange={(e) => setDepth(e.target.value)}>
            {DEPTH_MODES.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
          <button type="button" onClick={() => setDark((v) => !v)} className="hm-btn-outline px-2 text-xs" aria-label="Toggle dark preview">
            {dark ? "☀️" : "🌙"}
          </button>
          <button type="button" onClick={() => setFullscreen((v) => !v)} className="hm-btn-outline px-2 text-xs" aria-label="Toggle fullscreen preview">
            {fullscreen ? "⤡" : "⤢"}
          </button>
        </div>
      </div>
      <div
        className={`hm-card flex flex-col gap-3 overflow-x-auto overflow-y-auto p-4 ${fullscreen ? "flex-1" : "max-h-[70vh]"} ${dark ? "bg-slate-900 text-slate-100" : ""}`}
        // QB-083-090 §8: the light-mode card background/border now
        // matches the approved academic palette exactly, not this app's
        // own --color-surface/--color-border tokens -- skipped entirely
        // in dark mode, which is this component's own separate existing
        // feature and stays exactly as it was.
        style={dark ? undefined : { backgroundColor: academicColors.cardBackground, borderColor: academicColors.border }}
      >
        {visibleBlocks.length === 0 ? (
          <p className={`text-sm ${dark ? "text-slate-400" : "text-[var(--color-text-muted)]"}`}>Nothing to show in this mode.</p>
        ) : (
          visibleBlocks.map((block) => (
            <div key={block.id}>
              {block.caption && (
                <p className={`mb-1 text-xs font-semibold uppercase ${dark ? "text-slate-400" : "text-[var(--color-text-muted)]"}`}>{block.caption}</p>
              )}
              <ExplanationBlockPreview block={block} />
            </div>
          ))
        )}
      </div>
      {!fullscreen && (
        <p className="text-xs text-[var(--color-text-muted)]">
          This preview approximates typography/layout only -- the real native Android renderer
          (mobile/src/components/content-blocks/ContentBlockRenderer.tsx) is already built and live
          in the student app. Always confirm the actual on-device appearance, especially for SVG
          diagrams and interactive components, before approving.
        </p>
      )}
    </div>
  );
}
