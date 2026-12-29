"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import { sanitizeSvg } from "@/lib/contentBlocks";
import ExplanationPreview from "@/components/ceephysics/ExplanationPreview";
import MathFieldPreview from "@/components/ceephysics/MathFieldPreview";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import OriginBadge from "@/components/ceephysics/OriginBadge";
import SearchableSelect from "@/components/ceephysics/SearchableSelect";
import useGradeXiiChapters from "@/components/ceephysics/useGradeXiiChapters";
import { academicKind } from "@/components/ceephysics/academicKinds";

/**
 * G12-WP1A (Phase 6): the post-import editor for derivations, Q & A
 * entries and formulas.
 *
 * WHY
 * ---
 * Numericals have had a detail page since G12-CP04; these three never
 * did. Correcting a typo in an imported derivation meant Django admin
 * or re-importing the whole batch. That is tolerable for one pilot
 * chapter and not tolerable for twenty-five, which is exactly the
 * operational problem this work package exists to remove.
 *
 * ONE EDITOR, NOT THREE
 * ---------------------
 * The three types differ only in which fields they carry, and
 * academicKinds.js already describes that. So this is the Numerical
 * builder's own tabbed shape driven by that table, the same way the
 * list page and the import wizard already are. A fourth type would be
 * a dict entry, not a fourth page.
 *
 * PROVENANCE IS NEVER TOUCHED
 * ---------------------------
 * `content_origin` and `source_reference` are shown but not editable,
 * and never appear in a PATCH body. Whether a record came from a
 * source, from AI practice generation, or was verified against NEB is
 * a fact about where it came from -- editing its wording does not
 * change that, and silently flipping it during a typo fix would make
 * the provenance badges meaningless.
 *
 * The backend endpoints already existed (api/admin_academic_views.py,
 * AcademicContentAdminDetailView) -- nothing server-side changed for
 * this page.
 */

const DIFFICULTY_OPTIONS = ["basic", "standard", "advanced"];

function useSaver(onSave) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState(null);

  async function run(fields) {
    setSaving(true);
    setError("");
    try {
      await onSave(fields);
      setSavedAt(Date.now());
    } catch (err) {
      // DRF returns {field: ["message"]} -- surface the field name, or a
      // staff member just sees "Couldn't save" with no idea which box.
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }
  return { run, saving, error, savedAt };
}

function SaveRow({ saving, error, savedAt, onSave, children }) {
  return (
    <>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <div className="flex items-center gap-3">
        <button onClick={onSave} disabled={saving} className="hm-btn-primary self-start text-xs">
          {saving ? "Saving..." : "Save"}
        </button>
        {savedAt && !saving && !error && <span className="text-xs text-brand-green">Saved</span>}
        {children}
      </div>
    </>
  );
}

function ContentTab({ kind, record, onSave }) {
  const fields = useMemo(
    () => [...kind.editableFields, ...(kind.detail.extraFields || [])],
    [kind],
  );
  const modeByKey = useMemo(
    () => Object.fromEntries((kind.mathFields || []).map((f) => [f.key, f.mode])),
    [kind],
  );
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(fields.map((f) => [f.key, record[f.key] ?? ""])),
  );
  const { run, saving, error, savedAt } = useSaver(onSave);

  function set(key, value) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function save() {
    const payload = {};
    for (const f of fields) {
      const value = draft[f.key];
      // An emptied number must become null, not "", or DRF rejects it.
      payload[f.key] = f.type === "number" ? (value === "" ? null : Number(value)) : value;
    }
    run(payload);
  }

  return (
    <div className="flex flex-col gap-4">
      {fields.map((f) => {
        const value = draft[f.key] ?? "";
        const mode = modeByKey[f.key];
        return (
          <div key={f.key} className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[var(--color-text-muted)]">{f.label}</label>
            {f.type === "textarea" ? (
              <textarea
                value={value}
                onChange={(e) => set(f.key, e.target.value)}
                rows={f.rows || 3}
                className="hm-input"
              />
            ) : f.type === "select" ? (
              <select value={value} onChange={(e) => set(f.key, e.target.value)} className="hm-input">
                <option value="">— none —</option>
                {(f.options || []).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : (
              <input
                type={f.type === "number" ? "number" : "text"}
                value={value}
                onChange={(e) => set(f.key, e.target.value)}
                className={`hm-input ${mode === "bare" || mode === "inline" ? "font-mono text-xs" : ""}`}
              />
            )}
            {/* The same rendered preview the import review step shows --
                the only thing that catches valid-but-wrong LaTeX like
                "T^-2", which no validator can see. */}
            {mode && String(value).trim() ? (
              <MathFieldPreview label={`${f.label} — as the student sees it`} value={String(value)} mode={mode} />
            ) : null}
          </div>
        );
      })}
      <SaveRow saving={saving} error={error} savedAt={savedAt} onSave={save} />
    </div>
  );
}

function JsonTab({ label, hint, value, fieldKey, onSave, renderPreview }) {
  const [text, setText] = useState(() => JSON.stringify(value ?? [], null, 2));
  const { run, saving, error, savedAt } = useSaver(onSave);
  const [parseError, setParseError] = useState("");

  const parsed = useMemo(() => {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  }, [text]);

  function save() {
    if (parsed === undefined) {
      setParseError("Must be valid JSON.");
      return;
    }
    setParseError("");
    run({ [fieldKey]: parsed });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[var(--color-text-muted)]">{hint}</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={14}
        className="hm-input font-mono text-xs"
        aria-label={label}
      />
      {parseError && <p className="text-xs text-brand-red">{parseError}</p>}
      {parsed === undefined && text.trim() ? (
        <p className="text-xs text-brand-red">Not valid JSON yet — the preview returns once it parses.</p>
      ) : null}
      <SaveRow saving={saving} error={error} savedAt={savedAt} onSave={save} />
      {renderPreview && parsed !== undefined ? renderPreview(parsed) : null}
    </div>
  );
}

function DiagramTab({ record, fieldKey, onSave }) {
  const [svg, setSvg] = useState(record[fieldKey] || "");
  const { run, saving, error, savedAt } = useSaver(onSave);
  const trimmed = svg.trim();
  const looksLikeSvg = trimmed.toLowerCase().includes("<svg");

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[var(--color-text-muted)]">
        Inline SVG, optional. It must not load anything from the network — external{" "}
        <code>href</code>/<code>src</code>, non-fragment <code>url(...)</code> and{" "}
        <code>&lt;style&gt;</code> blocks are stripped before storage, so the preview below shows
        exactly what a student would see, not what was pasted.
      </p>
      <textarea
        value={svg}
        onChange={(e) => setSvg(e.target.value)}
        rows={10}
        className="hm-input font-mono text-xs"
        aria-label="Diagram SVG"
      />
      {trimmed && !looksLikeSvg && (
        <p className="rounded-lg bg-rose-50 px-2 py-1.5 text-xs font-semibold text-rose-700">
          ⚠ This has no &lt;svg&gt; element, so it is not a diagram and the save will be rejected.
        </p>
      )}
      {trimmed && looksLikeSvg && (
        <div className="hm-card flex flex-col gap-1 p-3 text-xs">
          <span className="font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            Diagram preview (after sanitisation)
          </span>
          <MixedMathText
            as="div"
            html={sanitizeSvg(svg)}
            className="flex justify-center [&_svg]:h-auto [&_svg]:max-h-80 [&_svg]:max-w-full [&_svg]:w-auto"
          />
        </div>
      )}
      <SaveRow saving={saving} error={error} savedAt={savedAt} onSave={() => run({ [fieldKey]: svg })} />
    </div>
  );
}

function ClassificationTab({ record, chapters, onSave }) {
  const [chapterId, setChapterId] = useState(String(record.chapter));
  const [difficulty, setDifficulty] = useState(record.difficulty || "standard");
  const [order, setOrder] = useState(record.order ?? "");
  const [isFreePreview, setIsFreePreview] = useState(!!record.is_free_preview);
  const [topic, setTopic] = useState(record.topic ?? "");
  const [subtopic, setSubtopic] = useState(record.subtopic ?? "");
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const { run, saving, error, savedAt } = useSaver(onSave);

  // Same cascading Chapter -> Topic -> Subtopic selects as the Numerical
  // builder's Classification tab, for the same reason: one chapter can
  // hold enough records that an untagged list is unusable.
  useEffect(() => {
    const request = chapterId
      ? ceephysicsApi.get(`/admin/content-topics/?chapter=${chapterId}`)
      : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [chapterId]);

  useEffect(() => {
    const request = topic ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${topic}`) : Promise.resolve([]);
    request.then(setSubtopics).catch(() => setSubtopics([]));
  }, [topic]);

  function changeChapter(value) {
    setChapterId(value);
    setTopic(""); // a topic from the old chapter is never valid under a new one
    setSubtopic("");
  }

  function changeTopic(value) {
    setTopic(value);
    setSubtopic("");
  }

  const topicOptions = useMemo(() => topics.map((t) => ({ id: t.id, label: t.name })), [topics]);
  const subtopicOptions = useMemo(() => subtopics.map((s) => ({ id: s.id, label: s.name })), [subtopics]);

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">
          Chapter (must stay Grade-XII)
        </label>
        <SearchableSelect value={chapterId} onChange={changeChapter} options={chapters} />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Topic</span>
          <SearchableSelect
            value={topic} onChange={changeTopic} options={topicOptions}
            emptyOptionLabel="— No topic —" placeholder="— No topic —"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Subtopic</span>
          <SearchableSelect
            value={subtopic} onChange={setSubtopic} options={subtopicOptions}
            emptyOptionLabel="— No subtopic —"
            placeholder={topic ? "— No subtopic —" : "Pick a topic first"}
            disabled={!topic}
          />
        </label>
      </div>
      {!topics.length && (
        <p className="text-xs italic text-[var(--color-text-muted)]">
          This chapter has no topics yet — add some under Curriculum Management to classify its content.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="hm-input w-auto">
          {DIFFICULTY_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <input
          type="number" value={order} onChange={(e) => setOrder(e.target.value)}
          placeholder="Order" className="hm-input w-28"
        />
      </div>
      <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
        <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
        Free sample (visible without a Grade-XII subscription)
      </label>
      <SaveRow
        saving={saving} error={error} savedAt={savedAt}
        onSave={() =>
          run({
            chapter: Number(chapterId),
            difficulty,
            order: order === "" ? 0 : Number(order),
            is_free_preview: isFreePreview,
            topic: topic || null,
            subtopic: subtopic || null,
          })
        }
      />
    </div>
  );
}

function ReviewTab({ kind, record, onSave, backHref }) {
  const { run, saving, error, savedAt } = useSaver(onSave);
  const checks = (kind.detail.readyChecks || []).map((c) => {
    const value = record[c.field];
    const ok = Array.isArray(value) ? value.length > 0 : !!String(value ?? "").trim();
    return { label: c.label, ok };
  });
  const readyToPublish = checks.every((c) => c.ok);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-[var(--color-text)]">Status: {record.status}</p>
      <div className="flex flex-col gap-1">
        {checks.map((c) => (
          <p key={c.label} className={`text-xs ${c.ok ? "text-brand-green" : "text-[var(--color-text-muted)]"}`}>
            {c.ok ? "✓" : "—"} {c.label}
          </p>
        ))}
      </div>
      {!readyToPublish && <p className="text-xs text-brand-red">Complete every item above before publishing.</p>}
      {/* Provenance is shown here and nowhere editable: it records where
          this record came from, which correcting its wording does not
          change. */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-muted)]">
        <span className="font-semibold uppercase tracking-wide">Provenance</span>
        <OriginBadge origin={record.content_origin} />
        <span>{record.content_origin || "source_derived"}</span>
        {record.source_reference ? <span>· {record.source_reference}</span> : null}
      </div>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <div className="flex gap-2">
        {record.status !== "published" ? (
          <button
            onClick={() => run({ status: "published" })}
            disabled={saving || !readyToPublish}
            className="hm-btn-primary text-xs"
          >
            Publish
          </button>
        ) : (
          <button onClick={() => run({ status: "draft" })} disabled={saving} className="hm-btn-outline text-xs">
            Unpublish (back to draft)
          </button>
        )}
        <Link href={backHref} className="hm-btn-outline text-xs">Back to library</Link>
      </div>
      {savedAt && !saving && !error && <span className="text-xs text-brand-green">Saved</span>}
    </div>
  );
}

export default function AcademicDetailEditor({ kindSlug }) {
  const kind = academicKind(kindSlug);
  const { id } = useParams();
  const chapters = useGradeXiiChapters();
  const [record, setRecord] = useState(null);
  const [tab, setTab] = useState("content");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const backHref = `/ceephysics/grade12/${kind.slug}`;

  // `loading` starts true and is only ever cleared here, so the effect
  // never sets state synchronously (react-hooks/set-state-in-effect).
  // The route remounts per id, so there is no stale-record case to
  // re-arm it for.
  useEffect(() => {
    let cancelled = false;
    ceephysicsApi
      .get(`/admin/grade12/${kind.slug}/${id}/`)
      .then((data) => { if (!cancelled) setRecord(data); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [kind.slug, id]);

  async function save(fields) {
    const updated = await ceephysicsApi.patch(`/admin/grade12/${kind.slug}/${id}/`, fields);
    setRecord(updated);
  }

  const tabs = useMemo(() => {
    const list = [{ key: "content", label: "Content" }];
    if (kind.detail.blocksField) list.push({ key: "blocks", label: "Answer blocks" });
    for (const f of kind.detail.jsonFields || []) list.push({ key: `json:${f.key}`, label: f.label });
    if (kind.detail.diagramField) list.push({ key: "diagram", label: "Diagram" });
    list.push({ key: "classification", label: "Classification" });
    list.push({ key: "review", label: "Review" });
    return list;
  }, [kind]);

  if (error) return <p className="p-6 text-sm text-brand-red">{error}</p>;
  if (loading || !record) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  const heading = record[kind.titleField] || `Untitled ${kind.singular}`;
  const jsonField = tab.startsWith("json:")
    ? (kind.detail.jsonFields || []).find((f) => f.key === tab.slice(5))
    : null;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href={backHref} className="text-xs font-semibold text-[var(--color-text-muted)]">
        ← Back to {kind.title}
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-bold text-[var(--color-text)]">
          <MixedMathText html={heading} />
        </h1>
        <OriginBadge origin={record.content_origin} />
        <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
          {record.status}
        </span>
      </div>

      <div className="flex flex-wrap gap-1 overflow-x-auto rounded-xl bg-[var(--color-surface-muted)] p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === t.key ? "bg-white text-brand-blue shadow-sm" : "text-[var(--color-text-muted)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="hm-card p-4">
        {tab === "content" && <ContentTab kind={kind} record={record} onSave={save} />}
        {tab === "blocks" && (
          <JsonTab
            label="Content blocks"
            hint="The same content-block schema the student app renders (core_concept, step_calculation, final_result, svg_diagram, ...). Each block needs a stable string id, a known type and an integer order."
            value={record[kind.detail.blocksField]}
            fieldKey={kind.detail.blocksField}
            onSave={save}
            renderPreview={(parsed) =>
              Array.isArray(parsed) ? <ExplanationPreview blocks={parsed} title="Student preview" /> : null
            }
          />
        )}
        {jsonField && (
          <JsonTab
            key={jsonField.key}
            label={jsonField.label}
            hint={jsonField.hint}
            value={record[jsonField.key]}
            fieldKey={jsonField.key}
            onSave={save}
          />
        )}
        {tab === "diagram" && (
          <DiagramTab record={record} fieldKey={kind.detail.diagramField} onSave={save} />
        )}
        {tab === "classification" && (
          <ClassificationTab record={record} chapters={chapters} onSave={save} />
        )}
        {tab === "review" && (
          <ReviewTab kind={kind} record={record} onSave={save} backHref={backHref} />
        )}
      </div>
    </div>
  );
}
