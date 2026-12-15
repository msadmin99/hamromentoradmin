"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import LatexPreview from "@/components/LatexPreview";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";
import { buildGraphSvg } from "@/lib/graphPlot";
import {
  BLOCK_CATEGORIES, BLOCK_KIND_BY_TYPE, BLOCK_TYPE_LABELS, DEPTH_MODES, makeBlock, sanitizeSvg,
} from "@/lib/contentBlocks";
import ExplanationPreview from "@/components/ceephysics/ExplanationPreview";

const REVIEW_STATUSES = [
  { key: "draft", label: "Draft" },
  { key: "ai_verified", label: "AI-verified (not faculty-reviewed)" },
  { key: "faculty_approved", label: "Faculty-approved" },
];

function setContentField(block, field, value) {
  return { ...block, content: { ...block.content, [field]: value } };
}

// --- per-"kind" content editors -------------------------------------------

// Rich-text formatting (ACS/AAM-09, 2026-12-08): mobile's renderer
// (ContentBlockRenderer.tsx's textHtml()) already injects `content.text`
// directly as `<p>${text}</p>` into its HTML/KaTeX view with no
// escaping -- so real rich text (bold/italic/underline) already works
// on-device today, the schema needed no change. The actual gap was
// purely in this editor: no convenient way to author that markup (a
// bare textarea, author would have to hand-type HTML tags) and no
// preview showing what the device will actually render. This wraps
// the current text-input selection with the exact tags the renderer
// already understands, plus a live raw-HTML preview underneath.
function wrapSelection(el, value, onValue, tagOpen, tagClose) {
  if (!el) {
    onValue(`${value}${tagOpen}text${tagClose}`);
    return;
  }
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;
  const selected = value.slice(start, end) || "text";
  const next = value.slice(0, start) + tagOpen + selected + tagClose + value.slice(end);
  onValue(next);
  requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(start + tagOpen.length, start + tagOpen.length + selected.length);
  });
}

// `getInput` is a function resolved lazily on click (never read during
// render) -- avoids "cannot access refs during render" for the
// per-list-item case below, where the target input is itself created
// during the same render pass.
function RichTextToolbar({ getInput, value, onChange }) {
  const buttons = [
    { label: "B", title: "Bold", open: "<strong>", close: "</strong>", className: "font-bold" },
    { label: "I", title: "Italic", open: "<em>", close: "</em>", className: "italic" },
    { label: "U", title: "Underline", open: "<u>", close: "</u>", className: "underline" },
  ];
  return (
    <div className="flex gap-1">
      {buttons.map((b) => (
        <button
          key={b.label} type="button" title={b.title}
          onClick={() => wrapSelection(getInput(), value, onChange, b.open, b.close)}
          className={`hm-btn-outline h-6 w-6 p-0 text-xs ${b.className}`}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}

function RichTextPreview({ text }) {
  if (!text?.trim()) return null;
  return (
    <div
      className="rounded-lg bg-[var(--color-surface-muted)] px-3 py-2 text-sm text-[var(--color-text)]"
      dangerouslySetInnerHTML={{ __html: text }}
    />
  );
}

function TextEditor({ block, onChange }) {
  const ref = useRef(null);
  const text = block.content.text || "";
  return (
    <div className="flex flex-col gap-1.5">
      <RichTextToolbar getInput={() => ref.current} value={text} onChange={(v) => onChange(setContentField(block, "text", v))} />
      <textarea
        ref={ref}
        className="hm-input w-full"
        rows={3}
        value={text}
        onChange={(e) => onChange(setContentField(block, "text", e.target.value))}
        placeholder="Block text -- select text and use B/I/U above to format"
      />
      <RichTextPreview text={text} />
    </div>
  );
}

function ListEditor({ block, onChange }) {
  const items = block.content.items || [];
  const refs = useRef([]);
  function setItems(next) {
    onChange(setContentField(block, "items", next));
  }
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex flex-col gap-1 rounded-lg border border-[var(--color-border)] p-2">
          <div className="flex items-center gap-2">
            <RichTextToolbar
              getInput={() => refs.current[i]}
              value={item}
              onChange={(v) => setItems(items.map((it, idx) => (idx === i ? v : it)))}
            />
            <button type="button" onClick={() => setItems(items.filter((_, idx) => idx !== i))} className="ml-auto text-xs font-semibold text-brand-red">
              Remove
            </button>
          </div>
          <input
            ref={(el) => { refs.current[i] = el; }}
            className="hm-input flex-1"
            value={item}
            onChange={(e) => setItems(items.map((it, idx) => (idx === i ? e.target.value : it)))}
          />
          <RichTextPreview text={item} />
        </div>
      ))}
      <button type="button" onClick={() => setItems([...items, ""])} className="hm-btn-outline self-start text-xs">
        + Add item
      </button>
    </div>
  );
}

// Faculty-friendly math-authoring controls (Additional Screenshot-
// Based Corrections, item 7, 2026-12-09): previously this was a bare
// textarea with no symbol support at all -- a faculty author had to
// already know LaTeX syntax by heart (\frac, \sqrt, Greek letter
// names, etc.) to write anything beyond plain text. These two rows
// insert the actual LaTeX at the cursor position; the common symbols
// (fraction/root/super-sub/vector/most-used Greek letters) stay
// always visible, the longer tail of less-common symbols lives under
// "More symbols" so the toolbar itself doesn't overwhelm. The
// underlying field is still the same raw LaTeX the backend has always
// stored -- never a second, incompatible format -- these buttons just
// write that syntax for you instead of requiring it be memorized.
const PRIMARY_MATH_SYMBOLS = [
  { label: "a/b", insert: "\\frac{}{}", cursorFromEnd: 3, title: "Fraction" },
  { label: "√", insert: "\\sqrt{}", cursorFromEnd: 1, title: "Square root" },
  { label: "xⁿ", insert: "^{}", cursorFromEnd: 1, title: "Superscript" },
  { label: "xₙ", insert: "_{}", cursorFromEnd: 1, title: "Subscript" },
  { label: "v⃗", insert: "\\vec{}", cursorFromEnd: 1, title: "Vector" },
  { label: "α", insert: "\\alpha ", title: "Alpha" },
  { label: "β", insert: "\\beta ", title: "Beta" },
  { label: "θ", insert: "\\theta ", title: "Theta" },
  { label: "Δ", insert: "\\Delta ", title: "Delta" },
  { label: "π", insert: "\\pi ", title: "Pi" },
  { label: "Σ", insert: "\\Sigma ", title: "Sigma" },
];
const MORE_MATH_SYMBOLS = [
  { label: "μ", insert: "\\mu ", title: "Mu" },
  { label: "λ", insert: "\\lambda ", title: "Lambda" },
  { label: "Ω", insert: "\\Omega ", title: "Omega" },
  { label: "ω", insert: "\\omega ", title: "omega" },
  { label: "ρ", insert: "\\rho ", title: "Rho" },
  { label: "γ", insert: "\\gamma ", title: "Gamma" },
  { label: "∞", insert: "\\infty ", title: "Infinity" },
  { label: "∫", insert: "\\int ", title: "Integral" },
  { label: "∂", insert: "\\partial ", title: "Partial derivative" },
  { label: "°", insert: "^\\circ ", title: "Degree" },
  { label: "×", insert: "\\times ", title: "Times" },
  { label: "·", insert: "\\cdot ", title: "Dot product" },
  { label: "±", insert: "\\pm ", title: "Plus-minus" },
  { label: "≈", insert: "\\approx ", title: "Approximately" },
  { label: "≤", insert: "\\leq ", title: "Less than or equal" },
  { label: "≥", insert: "\\geq ", title: "Greater than or equal" },
  { label: "→", insert: "\\rightarrow ", title: "Right arrow" },
];

function LatexEditor({ block, onChange }) {
  const textareaRef = useRef(null);
  const [showMore, setShowMore] = useState(false);

  function insertSymbol({ insert, cursorFromEnd = 0 }) {
    const el = textareaRef.current;
    const current = block.content.latex || "";
    const start = el ? el.selectionStart : current.length;
    const end = el ? el.selectionEnd : current.length;
    const next = current.slice(0, start) + insert + current.slice(end);
    onChange(setContentField(block, "latex", next));
    const cursorPos = start + insert.length - cursorFromEnd;
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1">
        {PRIMARY_MATH_SYMBOLS.map((s) => (
          <button key={s.label} type="button" title={s.title} onClick={() => insertSymbol(s)} className="hm-btn-outline min-w-[2rem] px-1.5 py-0.5 text-xs">
            {s.label}
          </button>
        ))}
        <button type="button" onClick={() => setShowMore((v) => !v)} className="hm-btn-outline px-1.5 py-0.5 text-xs">
          {showMore ? "Fewer symbols ▲" : "More symbols ▼"}
        </button>
      </div>
      {showMore && (
        <div className="flex flex-wrap gap-1 rounded-lg bg-[var(--color-surface-muted)] p-1.5">
          {MORE_MATH_SYMBOLS.map((s) => (
            <button key={s.label} type="button" title={s.title} onClick={() => insertSymbol(s)} className="hm-btn-outline min-w-[2rem] px-1.5 py-0.5 text-xs">
              {s.label}
            </button>
          ))}
        </div>
      )}
      <textarea
        ref={textareaRef}
        className="hm-input w-full font-mono"
        rows={2}
        value={block.content.latex || ""}
        onChange={(e) => onChange(setContentField(block, "latex", e.target.value))}
        placeholder="LaTeX source, e.g. v = u + a t -- or use the symbol buttons above"
      />
      {/* QB-051/104: same inline-vs-display rule as the read-only preview. */}
      <LatexPreview value={block.content.latex} displayMode={block.type !== "inline_equation"} />
    </div>
  );
}

function SvgEditor({ block, onChange }) {
  const clean = useMemo(() => sanitizeSvg(block.content.svg), [block.content.svg]);
  return (
    <div className="flex flex-col gap-1.5">
      <MediaUploadRow
        onUploaded={async (asset) => {
          const resp = await fetch(asset.url);
          const text = await resp.text();
          onChange({ ...setContentField(block, "svg", text), media: [{ asset_id: asset.id, kind: asset.kind }] });
        }}
      />
      <details className="text-xs" open={!block.content.svg}>
        <summary className="cursor-pointer font-semibold text-[var(--color-text-muted)]">
          Advanced: paste/author raw SVG markup directly
        </summary>
        <textarea
          className="hm-input mt-1.5 w-full font-mono"
          rows={4}
          value={block.content.svg || ""}
          onChange={(e) => onChange(setContentField(block, "svg", e.target.value))}
          placeholder="<svg ...>...</svg> -- raw SVG markup"
        />
      </details>
      {clean && (
        <div
          className="max-h-48 overflow-auto rounded-lg border border-[var(--color-border)] bg-white p-2"
          dangerouslySetInnerHTML={{ __html: clean }}
        />
      )}
    </div>
  );
}

function MediaUploadRow({ onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const asset = await ceephysicsUploadFields("/admin/qbank/media/", "POST", { file });
      onUploaded(asset);
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex items-center gap-2">
      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleFile} disabled={uploading} className="text-xs" />
      {uploading && <span className="text-xs text-[var(--color-text-muted)]">Uploading...</span>}
      {error && <span className="text-xs text-brand-red">{error}</span>}
    </div>
  );
}

function ImageEditor({ block, onChange }) {
  return (
    <div className="flex flex-col gap-1.5">
      <MediaUploadRow
        onUploaded={(asset) => onChange(setContentField({ ...block, media: [{ asset_id: asset.id, kind: asset.kind }] }, "url", asset.url))}
      />
      <p className="text-xs text-[var(--color-text-muted)]">Or paste an existing managed asset URL:</p>
      <input
        className="hm-input"
        value={block.content.url || ""}
        onChange={(e) => onChange(setContentField(block, "url", e.target.value))}
        placeholder="https://..."
      />
      <input
        className="hm-input"
        value={block.content.alt_text || ""}
        onChange={(e) => onChange(setContentField(block, "alt_text", e.target.value))}
        placeholder="Alt text (accessibility)"
      />
      {block.content.url && <img src={block.content.url} alt={block.content.alt_text || ""} className="max-h-40 rounded-lg border border-[var(--color-border)]" />}
    </div>
  );
}

function GraphEditor({ block, onChange }) {
  const equation = block.content.equation || "";
  const xMin = block.content.x_min;
  const xMax = block.content.x_max;
  const svg = equation ? buildGraphSvg({ equation, x_min: xMin, x_max: xMax }) : null;

  return (
    <div className="flex flex-col gap-1.5">
      <input
        className="hm-input"
        value={equation}
        onChange={(e) => onChange(setContentField(block, "equation", e.target.value))}
        placeholder="Equation this graph plots, e.g. 5*x or 100*exp(-0.0693*x)"
      />
      <div className="flex gap-2">
        <input
          type="number" className="hm-input w-24" placeholder="x min"
          value={xMin ?? ""} onChange={(e) => onChange(setContentField(block, "x_min", e.target.value === "" ? undefined : Number(e.target.value)))}
        />
        <input
          type="number" className="hm-input w-24" placeholder="x max"
          value={xMax ?? ""} onChange={(e) => onChange(setContentField(block, "x_max", e.target.value === "" ? undefined : Number(e.target.value)))}
        />
      </div>
      <textarea
        className="hm-input"
        rows={2}
        value={block.content.notes || ""}
        onChange={(e) => onChange(setContentField(block, "notes", e.target.value))}
        placeholder="Axis labels / notes"
      />
      {equation && (
        svg ? (
          <div className="flex justify-center rounded-lg bg-[var(--color-surface-muted)] p-2" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <p className="text-xs text-brand-red">
            Couldn&apos;t parse this equation -- supported: numbers, x, pi, e, + - * / ^, parentheses, and
            sin/cos/tan/asin/acos/atan/sqrt/exp/log/log10/abs. This is the exact same grammar the student app
            evaluates, so a working preview here means it will render correctly on-device too.
          </p>
        )
      )}
      <p className="text-[10px] text-[var(--color-text-muted)]">
        Live preview, same safe expression evaluator used by the Android renderer (never arbitrary code execution).
      </p>
    </div>
  );
}

function TableEditor({ block, onChange }) {
  const headers = block.content.headers || [];
  const rows = block.content.rows || [];
  function setHeaders(next) {
    onChange(setContentField(block, "headers", next));
  }
  function setRows(next) {
    onChange(setContentField(block, "rows", next));
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          className="hm-input flex-1"
          value={headers.join(" | ")}
          onChange={(e) => setHeaders(e.target.value.split("|").map((h) => h.trim()))}
          placeholder="Column headers, separated by |"
        />
      </div>
      {rows.map((row, ri) => (
        <div key={ri} className="flex items-center gap-2">
          <input
            className="hm-input flex-1"
            value={row.join(" | ")}
            onChange={(e) => setRows(rows.map((r, idx) => (idx === ri ? e.target.value.split("|").map((c) => c.trim()) : r)))}
          />
          <button type="button" onClick={() => setRows(rows.filter((_, idx) => idx !== ri))} className="text-xs font-semibold text-brand-red">
            Remove row
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setRows([...rows, headers.map(() => "")])} className="hm-btn-outline self-start text-xs">
        + Add row
      </button>
    </div>
  );
}

function OptionAnalysisEditor({ block, onChange }) {
  const options = block.content.options || [];
  function setOptions(next) {
    onChange(setContentField(block, "options", next));
  }
  return (
    <div className="flex flex-col gap-2">
      {options.map((opt, i) => (
        <div key={i} className="rounded-lg bg-[var(--color-surface-muted)] p-2">
          <p className={`text-xs font-semibold ${opt.is_correct ? "text-brand-green" : "text-[var(--color-text-muted)]"}`}>
            {opt.is_correct ? "✓ " : "— "}{opt.option_text}
          </p>
          <textarea
            className="hm-input mt-1 w-full"
            rows={2}
            value={opt.text || ""}
            onChange={(e) => setOptions(options.map((o, idx) => (idx === i ? { ...o, text: e.target.value } : o)))}
            placeholder="Why this option is right/wrong"
          />
        </div>
      ))}
      {options.length === 0 && (
        <p className="text-xs text-[var(--color-text-muted)]">No options captured (this block was created before the question had options loaded).</p>
      )}
    </div>
  );
}

// Mirrors mobile/src/components/physics-sim/registry.ts's
// PHYSICS_SIM_REGISTRY keys, each with the numeric params its real
// formula needs (AAM-11, 2026-12-08: all six follow-up components are
// now implemented, matching the registry exactly). Kept as a small
// static list here rather than imported cross-project -- this admin
// and the mobile app are deliberately separate build targets.
const PHYSICS_SIM_COMPONENTS = [
  { id: "projectile_motion", label: "Projectile Motion", params: ["v0", "angle", "g"] },
  { id: "vector_addition", label: "Vector Addition", params: ["mag1", "angle1", "mag2", "angle2"] },
  { id: "vector_resolution", label: "Vector Resolution", params: ["magnitude", "angle"] },
  { id: "newtons_second_law", label: "Newton's Second Law", params: ["mass", "force"] },
  { id: "friction", label: "Friction", params: ["mass", "appliedForce", "mu"] },
  { id: "ohms_law", label: "Ohm's Law", params: ["voltage", "resistance"] },
  { id: "convex_lens", label: "Convex Lens", params: ["objectDistance", "focalLength", "objectHeight"] },
];

function PhysicsSimEditor({ block, onChange }) {
  const componentId = block.content.component_id || "";
  const params = block.content.params || {};
  const spec = PHYSICS_SIM_COMPONENTS.find((c) => c.id === componentId);

  function setComponentId(id) {
    const nextSpec = PHYSICS_SIM_COMPONENTS.find((c) => c.id === id);
    const nextParams = {};
    (nextSpec?.params || []).forEach((p) => { nextParams[p] = params[p] ?? ""; });
    onChange(setContentField({ ...block, content: { ...block.content, params: nextParams } }, "component_id", id));
  }

  function setParam(key, value) {
    onChange(setContentField(block, "params", { ...params, [key]: value === "" ? undefined : Number(value) }));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <select className="hm-input" value={componentId} onChange={(e) => setComponentId(e.target.value)}>
        <option value="">— Select interactive component —</option>
        {PHYSICS_SIM_COMPONENTS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      {spec && (
        <div className="grid grid-cols-2 gap-2">
          {spec.params.map((p) => (
            <label key={p} className="flex flex-col gap-0.5 text-[10px] text-[var(--color-text-muted)]">
              {p}
              <input
                type="number" className="hm-input py-1 text-xs"
                value={params[p] ?? ""} onChange={(e) => setParam(p, e.target.value)}
              />
            </label>
          ))}
        </div>
      )}
      <input
        className="hm-input"
        value={block.caption || ""}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
        placeholder="Caption shown above the component"
      />
      <p className="text-[10px] text-[var(--color-text-muted)]">
        No live preview here (this is a React Native component, not renderable in a browser) -- verify on a
        real device after saving. Parameters match this component&apos;s registry entry on mobile exactly.
      </p>
    </div>
  );
}

function DeferredEditor({ block, onChange }) {
  if (block.type === "physics_simulation") return <PhysicsSimEditor block={block} onChange={onChange} />;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs text-[var(--color-text-muted)]">
        This interactive block type has no registry entry yet -- this block records a caption/placeholder
        only, not a working component.
      </p>
      <input
        className="hm-input"
        value={block.caption || ""}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
        placeholder="What this component would show, for later authoring"
      />
    </div>
  );
}

const EDITORS = {
  text: TextEditor, list: ListEditor, latex: LatexEditor, svg: SvgEditor,
  image: ImageEditor, graph: GraphEditor, table: TableEditor,
  option_analysis: OptionAnalysisEditor, deferred: DeferredEditor,
};

// --- preview ----------------------------------------------------------------
// The rendered final-content preview itself now lives in the shared
// ExplanationPreview.js (used here for the live preview pane below,
// and by the Review Queue's read-only "Academic Review" mode) -- no
// longer a second, locally-duplicated copy of the same block-type
// switch statement.

// --- one block row ---------------------------------------------------------

function blockIsEmpty(kind, content) {
  const c = content || {};
  switch (kind) {
    case "latex": return !c.latex;
    case "svg": return !c.svg;
    case "image": return !c.url;
    case "list": return !(c.items || []).length;
    case "table": return !(c.headers || []).length;
    case "option_analysis": return !(c.options || []).length;
    default: return !c.text;
  }
}

function BlockRow({ block, index, total, onUpdate, onMove, onDuplicate, onDelete }) {
  const kind = BLOCK_KIND_BY_TYPE[block.type] || "text";
  // Compact by default (item 9, 2026-12-09): a freshly-added, still-
  // empty block starts expanded so authoring it is immediate; an
  // already-authored block (loaded from an existing question, or
  // just finished) starts collapsed so reviewing a long explanation
  // with many blocks doesn't mean scrolling through every block's
  // full editor at once -- the owner's own "compact/collapsible"
  // complaint about this exact screen.
  const [expanded, setExpanded] = useState(() => blockIsEmpty(kind, block.content));
  const Editor = EDITORS[kind] || TextEditor;

  function toggleDepth(depthKey) {
    const current = block.depth || DEPTH_MODES.map((d) => d.key);
    const next = current.includes(depthKey) ? current.filter((d) => d !== depthKey) : [...current, depthKey];
    onUpdate({ ...block, depth: next.length === DEPTH_MODES.length ? null : next });
  }

  return (
    <div className="hm-card p-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setExpanded((v) => !v)} className="flex items-center gap-2 text-left">
          <span
            title={block.type}
            className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-text-muted)]"
          >
            {BLOCK_TYPE_LABELS[block.type] || block.type}
          </span>
          {!expanded && !blockIsEmpty(kind, block.content) && (
            <span className="max-w-xs truncate text-xs text-[var(--color-text-muted)]">
              {(block.content?.text || block.content?.latex || block.caption || "").replace(/<[^>]+>/g, "") || "(authored)"}
            </span>
          )}
          <span className="text-xs text-[var(--color-text-muted)]">{expanded ? "▾" : "▸"}</span>
        </button>
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={index === 0} onClick={() => onMove(index, -1)} className="text-xs disabled:opacity-30">↑</button>
          <button type="button" disabled={index === total - 1} onClick={() => onMove(index, 1)} className="text-xs disabled:opacity-30">↓</button>
          <button type="button" onClick={() => onDuplicate(index)} className="hm-btn-outline text-xs">Duplicate</button>
          <button type="button" onClick={() => onDelete(index)} className="text-xs font-semibold text-brand-red">Delete</button>
        </div>
      </div>
      {expanded && (
        <div className="mt-2 flex flex-col gap-2">
          <Editor block={block} onChange={onUpdate} />
          <input
            className="hm-input text-xs"
            value={block.caption || ""}
            onChange={(e) => onUpdate({ ...block, caption: e.target.value })}
            placeholder="Caption (optional)"
          />
          <div className="flex items-center gap-3 text-[10px] text-[var(--color-text-muted)]">
            <span className="font-semibold uppercase">Shown in:</span>
            {DEPTH_MODES.map((d) => (
              <label key={d.key} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={!block.depth || block.depth.includes(d.key)}
                  onChange={() => toggleDepth(d.key)}
                />
                {d.label}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AddBlockMenu({ question, onAdd }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} className="hm-btn-primary text-xs">+ Add block</button>
      {open && (
        <div className="absolute z-10 mt-1 max-h-80 w-72 overflow-auto rounded-lg border border-[var(--color-border)] bg-white p-2 shadow-lg">
          {BLOCK_CATEGORIES.map((cat) => (
            <div key={cat.label} className="mb-2">
              <p className="px-1 text-[10px] font-bold uppercase text-[var(--color-text-muted)]">{cat.label}</p>
              {cat.types.map(([type]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => { onAdd(makeBlock(type, question)); setOpen(false); }}
                  className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-[var(--color-surface-muted)]"
                >
                  {BLOCK_TYPE_LABELS[type] || type}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- main component ---------------------------------------------------------

export default function ExplanationBuilder({ questionId }) {
  const [question, setQuestion] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [reviewStatus, setReviewStatus] = useState("draft");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    ceephysicsApi.get(`/admin/qbank/questions/${questionId}/`).then((q) => {
      setQuestion(q);
      setBlocks((q.explanation_blocks || []).map((b, i) => ({ ...b, order: i })));
      setReviewStatus(q.content_review_status || "draft");
      setLoading(false);
    });
  }, [questionId]);

  function updateBlocks(next) {
    setBlocks(next.map((b, i) => ({ ...b, order: i })));
    setDirty(true);
  }

  function handleUpdate(index, nextBlock) {
    updateBlocks(blocks.map((b, i) => (i === index ? nextBlock : b)));
  }

  function handleMove(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    updateBlocks(next);
  }

  function handleDuplicate(index) {
    const copy = { ...blocks[index], id: `${blocks[index].id}-copy-${Date.now().toString(36)}` };
    const next = [...blocks];
    next.splice(index + 1, 0, copy);
    updateBlocks(next);
  }

  function handleDelete(index) {
    // Protected removal (Additional Screenshot-Based Corrections,
    // 2026-12-09): a block delete here isn't persisted until the
    // explicit Save button is pressed, but it's still irreversible
    // once that happens -- a confirm keeps a stray click from quietly
    // losing authored content (a diagram, a derivation) with no undo.
    if (!confirm("Remove this block? This can't be undone once you save.")) return;
    updateBlocks(blocks.filter((_, i) => i !== index));
  }

  function handleAdd(block) {
    updateBlocks([...blocks, block]);
  }

  async function save(nextStatus) {
    setSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch(`/admin/qbank/questions/${questionId}/`, {
        explanation_blocks: blocks,
        content_review_status: nextStatus || reviewStatus,
        // Backend requires this explicit flag before accepting a
        // transition to faculty_approved -- the confirm() dialog below
        // is a UX nicety, not the actual authorization (ACS-06).
        ...(nextStatus === "faculty_approved" ? { faculty_approval_confirmed: true } : {}),
      });
      setReviewStatus(updated.content_review_status);
      setDirty(false);
    } catch (err) {
      setError(err.message || "Couldn't save -- check each block for a missing id/type/order.");
    } finally {
      setSaving(false);
    }
  }

  async function approveAsFaculty() {
    if (!confirm("Mark this question's content as faculty-approved? This should only be done after a real academic review.")) return;
    setReviewStatus("faculty_approved");
    await save("faculty_approved");
  }

  if (loading) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Explanation Builder</h1>
        <p className="mt-1 text-sm text-[var(--color-text)]">{question.text}</p>
        <div className="mt-1 flex flex-col gap-0.5">
          {question.options.map((o) => (
            <p key={o.id} className={`text-xs ${o.is_correct ? "font-semibold text-brand-green" : "text-[var(--color-text-muted)]"}`}>
              {o.is_correct ? "✓ " : "— "}{o.text}
            </p>
          ))}
        </div>
      </div>

      <div className="hm-card flex flex-col gap-2 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[var(--color-text)]">Review status:</span>
          <select
            className="hm-input w-auto text-xs"
            value={reviewStatus}
            onChange={(e) => setReviewStatus(e.target.value)}
          >
            {/* Faculty-approved is deliberately excluded here unless it's
                already the current status: the backend (ACS-06) only
                accepts that transition with an explicit
                faculty_approval_confirmed flag, which this generic Save
                button does not send. Selecting it from this dropdown and
                clicking plain "Save" used to silently 400 and leave the
                question on "draft" -- the confirmed cause of questions
                that an admin believed they'd approved staying unapproved
                (2026-12-09). Use the dedicated button below instead. */}
            {REVIEW_STATUSES.filter((s) => s.key !== "faculty_approved" || reviewStatus === "faculty_approved")
              .map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <button type="button" onClick={() => save()} disabled={saving} className="hm-btn-primary text-xs">
            {saving ? "Saving..." : dirty ? "Save changes" : "Save"}
          </button>
          {reviewStatus !== "faculty_approved" && (
            <button type="button" onClick={approveAsFaculty} disabled={saving} className="hm-btn-outline text-xs">
              Approve as faculty-reviewed
            </button>
          )}
        </div>
        {reviewStatus !== "faculty_approved" && (
          <p className="text-xs text-[var(--color-text-muted)]">
            Faculty approval is a separate, deliberate action -- use &ldquo;Approve as faculty-reviewed&rdquo; above. It is not set by the status dropdown or the plain Save button.
          </p>
        )}
        {error && <p className="text-xs font-semibold text-brand-red">{error}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[var(--color-text)]">Blocks ({blocks.length})</p>
            <AddBlockMenu question={question} onAdd={handleAdd} />
          </div>
          {blocks.length === 0 && (
            <p className="text-xs text-[var(--color-text-muted)]">
              No blocks yet -- the student app will show the plain legacy explanation text until you add some.
            </p>
          )}
          {blocks.map((block, index) => (
            <BlockRow
              key={block.id}
              block={block}
              index={index}
              total={blocks.length}
              onUpdate={(next) => handleUpdate(index, next)}
              onMove={handleMove}
              onDuplicate={handleDuplicate}
              onDelete={handleDelete}
            />
          ))}
        </div>

        <ExplanationPreview blocks={blocks} sticky />
      </div>
    </div>
  );
}
