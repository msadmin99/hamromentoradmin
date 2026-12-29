"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import SearchableSelect from "@/components/ceephysics/SearchableSelect";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import AcademicRowPreview from "@/components/ceephysics/AcademicRowPreview";
import { academicKind } from "@/components/ceephysics/academicKinds";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

/**
 * G12-7TAB (2026-12-29): the AI-JSON bulk-import wizard for Derivations,
 * Formulas and Q & A.
 *
 * Deliberately the same three steps, the same wording and the same
 * correct-in-place behaviour as NumericalBulkImport -- an admin who has
 * used that one already knows this one. The difference is that one
 * component serves three content types, driven by academicKinds.js, so
 * the three cannot drift apart.
 *
 * Nothing here writes content: step 1 stages a batch, step 2 commits
 * only the rows the admin ticked, and every committed row lands as a
 * draft for review.
 */

const STEPS = [
  { n: 1, label: "Choose chapter, topic & file" },
  { n: 2, label: "Preview, fix & confirm" },
  { n: 3, label: "Done" },
];

function useGradeXiiChapters() {
  const [chapters, setChapters] = useState([]);
  useEffect(() => {
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ])
      .then(([units, subjects, allChapters]) => {
        const xiiUnitIds = new Set(units.filter((u) => u.grade_classification === "xii").map((u) => u.id));
        const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]));
        const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
        setChapters(
          allChapters
            .filter((c) => xiiUnitIds.has(c.unit))
            .map((c) => {
              const unit = unitById[c.unit];
              const subject = unit ? subjectById[unit.subject] : null;
              return { ...c, label: [subject?.name, unit?.name, c.name].filter(Boolean).join(" › ") };
            }),
        );
      })
      .catch(() => setChapters([]));
  }, []);
  return chapters;
}

function CountPill({ label, value, tone }) {
  const tones = {
    neutral: "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]",
    good: "bg-emerald-50 text-emerald-700",
    bad: "bg-rose-50 text-rose-700",
    warn: "bg-amber-50 text-amber-700",
  };
  return (
    <div className={`rounded-lg px-3 py-2 ${tones[tone] || tones.neutral}`}>
      <div className="text-base font-bold leading-none">{value}</div>
      <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide">{label}</div>
    </div>
  );
}

function EditableRow({ kind, row, onSave, saving }) {
  const [fields, setFields] = useState(() =>
    Object.fromEntries(kind.editableFields.map((f) => [f.key, row.raw[f.key] ?? ""])),
  );

  function set(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
      {kind.editableFields.map((f) =>
        f.type === "textarea" ? (
          <textarea
            key={f.key}
            value={fields[f.key]}
            onChange={(e) => set(f.key, e.target.value)}
            placeholder={f.label}
            rows={f.rows || 2}
            className="hm-input text-xs"
          />
        ) : (
          <input
            key={f.key}
            value={fields[f.key]}
            onChange={(e) => set(f.key, e.target.value)}
            placeholder={f.label}
            className="hm-input text-xs"
          />
        ),
      )}
      <p className="text-[10px] text-[var(--color-text-muted)]">
        Diagrams and structured content blocks aren&apos;t editable here — correct the JSON file and re-upload for those.
      </p>
      <button type="button" disabled={saving} onClick={() => onSave(fields)} className="hm-btn-primary self-start text-xs">
        {saving ? "Saving..." : "Save correction & re-validate"}
      </button>
    </div>
  );
}

export default function AcademicBulkImport({ slug }) {
  const kind = useMemo(() => academicKind(slug), [slug]);
  const chapters = useGradeXiiChapters();
  const chapterOptions = useMemo(() => chapters.map((c) => ({ id: c.id, label: c.label })), [chapters]);

  const [chapterId, setChapterId] = useState("");
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [contentOrigin, setContentOrigin] = useState("source_derived");
  const [file, setFile] = useState(null);

  const [batch, setBatch] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [editingRow, setEditingRow] = useState(null);
  const [previewRows, setPreviewRows] = useState(new Set());
  const [rowSaving, setRowSaving] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const request = chapterId ? ceephysicsApi.get(`/admin/content-topics/?chapter=${chapterId}`) : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [chapterId]);

  useEffect(() => {
    const request = topic ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${topic}`) : Promise.resolve([]);
    request.then(setSubtopics).catch(() => setSubtopics([]));
  }, [topic]);

  const topicOptions = useMemo(() => topics.map((t) => ({ id: t.id, label: t.name })), [topics]);
  const subtopicOptions = useMemo(() => subtopics.map((s) => ({ id: s.id, label: s.name })), [subtopics]);

  function changeChapter(value) {
    setChapterId(value);
    setTopic("");
    setSubtopic("");
  }

  function toggleRow(rowNumber) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  }

  // Kept separate from `selected` on purpose: opening a preview must
  // never change which rows are ticked for import.
  function togglePreview(rowNumber) {
    setPreviewRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  }

  const base = `/admin/grade12/${kind.slug}/bulk-import`;

  async function handleParse(e) {
    e.preventDefault();
    if (!chapterId || !file) return;
    setBusy(true);
    setError("");
    try {
      const data = await ceephysicsUploadFields(`${base}/parse/`, "POST", {
        file,
        chapter: chapterId,
        topic: topic || undefined,
        subtopic: subtopic || undefined,
        content_origin: contentOrigin,
      });
      setBatch(data);
      setSelected(new Set(data.rows.filter((r) => r.valid).map((r) => r.row_number)));
    } catch (err) {
      setError(err.message || "Couldn't parse this file.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRowCorrection(rowNumber, fields) {
    setRowSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch(`${base}/${batch.id}/rows/${rowNumber}/`, fields);
      setBatch(updated);
      if (updated.rows.find((r) => r.row_number === rowNumber)?.valid) {
        setSelected((prev) => new Set(prev).add(rowNumber));
      }
      setEditingRow(null);
    } catch (err) {
      setError(err.message || "Couldn't save that correction.");
    } finally {
      setRowSaving(false);
    }
  }

  async function handleConfirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await ceephysicsApi.post(`${base}/${batch.id}/confirm/`, {
        row_numbers: Array.from(selected),
      });
      setSummary(result);
      setBatch(null);
      setFile(null);
    } catch (err) {
      setError(err.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setSummary(null);
    setBatch(null);
    setFile(null);
    setError("");
  }

  const currentStep = summary ? 3 : batch ? 2 : 1;
  const report = batch?.report;
  const listHref = `/ceephysics/grade12/${kind.slug}`;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href={listHref} className="text-xs font-semibold text-[var(--color-text-muted)]">
        ← Back to {kind.title}
      </Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">
        {kind.icon} Bulk Import {kind.title}
      </h1>
      <p className="max-w-2xl text-xs text-[var(--color-text-muted)]">{kind.blurb}</p>
      <p className="max-w-2xl text-xs text-[var(--color-text-muted)]">
        Give an AI tool the authoring guide for this content type plus your source material; it returns one JSON file for a
        single chapter and topic. Everything imported lands as a <strong>draft</strong> — review and publish afterward.
      </p>

      <div className="flex items-center gap-2 text-xs">
        {STEPS.map((s) => (
          <div
            key={s.n}
            className={`rounded-full px-3 py-1 font-semibold ${
              currentStep === s.n
                ? "bg-brand-blue text-white"
                : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
            }`}
          >
            {s.n}. {s.label}
          </div>
        ))}
      </div>

      {error && <p className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700">{error}</p>}

      {currentStep === 1 && (
        <form onSubmit={handleParse} className="hm-card flex max-w-xl flex-col gap-3 p-4">
          <label className="text-xs font-semibold text-[var(--color-text)]">Chapter</label>
          <SearchableSelect options={chapterOptions} value={chapterId} onChange={changeChapter} placeholder="Choose a Grade-XII chapter" />

          <label className="text-xs font-semibold text-[var(--color-text)]">Topic (recommended)</label>
          <SearchableSelect options={topicOptions} value={topic} onChange={setTopic} placeholder={chapterId ? "Choose a topic" : "Choose a chapter first"} />
          <p className="text-[10px] text-[var(--color-text-muted)]">
            The topic is what connects this content to lectures, numericals, MCQs and past questions on the same concept.
          </p>

          <label className="text-xs font-semibold text-[var(--color-text)]">Subtopic (optional)</label>
          <SearchableSelect options={subtopicOptions} value={subtopic} onChange={setSubtopic} placeholder={topic ? "Choose a subtopic" : "Choose a topic first"} />

          <label className="text-xs font-semibold text-[var(--color-text)]">Where did this content come from?</label>
          <select value={contentOrigin} onChange={(e) => setContentOrigin(e.target.value)} className="hm-input text-xs">
            <option value="source_derived">Source-derived — written from supplied academic material</option>
            <option value="ai_practice">AI-generated practice content</option>
          </select>
          <p className="text-[10px] text-[var(--color-text-muted)]">
            Kept with every record so AI practice content is never presented as authentic examination material.
          </p>

          <label className="text-xs font-semibold text-[var(--color-text)]">JSON file</label>
          <input type="file" accept="application/json,.json" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hm-input text-xs" />

          <button type="submit" disabled={!chapterId || !file || busy} className="hm-btn-primary self-start text-xs">
            {busy ? "Validating..." : "Validate & preview"}
          </button>
        </form>
      )}

      {currentStep === 2 && batch && (
        <div className="flex flex-col gap-3">
          {report && (
            <div className="flex flex-wrap gap-2">
              <CountPill label="Total" value={report.total} tone="neutral" />
              <CountPill label="Valid" value={report.valid} tone="good" />
              <CountPill label="Invalid" value={report.invalid} tone={report.invalid ? "bad" : "neutral"} />
              <CountPill label="Duplicates" value={report.duplicates} tone={report.duplicates ? "warn" : "neutral"} />
              <CountPill label="Selected" value={selected.size} tone="neutral" />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(new Set(batch.rows.filter((r) => r.valid).map((r) => r.row_number)))}
              className="hm-btn-outline text-xs"
            >
              Select all valid
            </button>
            <button type="button" onClick={() => setSelected(new Set())} className="hm-btn-outline text-xs">
              Clear selection
            </button>
            <button
              type="button"
              onClick={() =>
                setPreviewRows((prev) =>
                  prev.size === batch.rows.length ? new Set() : new Set(batch.rows.map((r) => r.row_number)),
                )
              }
              className="hm-btn-outline text-xs"
            >
              {previewRows.size === batch.rows.length ? "Hide all previews" : "Show all previews"}
            </button>
            <button type="button" onClick={startOver} className="hm-btn-outline text-xs">
              Start over
            </button>
            <button type="button" disabled={selected.size === 0 || busy} onClick={handleConfirm} className="hm-btn-primary text-xs">
              {busy ? "Importing..." : `Import ${selected.size} as draft${selected.size === 1 ? "" : "s"}`}
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {batch.rows.map((row) => {
              const heading = row.raw[kind.titleField] || "(untitled)";
              const sub = row.raw[kind.subtitleField];
              return (
                <div
                  key={row.row_number}
                  className={`hm-card p-3 ${row.valid ? "" : "border-l-4 border-rose-400"}`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      disabled={!row.valid}
                      checked={selected.has(row.row_number)}
                      onChange={() => toggleRow(row.row_number)}
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold text-[var(--color-text-muted)]">#{row.row_number}</span>
                        {row.valid ? (
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">VALID</span>
                        ) : (
                          <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">INVALID</span>
                        )}
                        {row.duplicate_of && (
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            {row.duplicate_of === "existing" ? "ALREADY IN CHAPTER" : `DUPLICATE OF #${row.duplicate_of}`}
                          </span>
                        )}
                      </div>
                      {/* G12-5B: these two passed `text=` while
                          MixedMathText reads `html=`, so the prop was
                          undefined and the component's own `if (!html)
                          return null` meant every heading and subheading
                          in this review step rendered as nothing at all.
                          Every other MixedMathText call site in the app
                          already used `html`. */}
                      <div className="mt-1 text-xs font-semibold text-[var(--color-text)]">
                        <MixedMathText html={String(heading)} />
                      </div>
                      {sub && (
                        <div className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                          <MixedMathText html={String(sub)} />
                        </div>
                      )}
                      {row.errors?.length > 0 && (
                        <ul className="mt-2 list-disc pl-4 text-[11px] text-rose-700">
                          {row.errors.map((e, i) => (
                            <li key={i}>{e}</li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => togglePreview(row.row_number)}
                          className="text-[11px] font-semibold text-brand-blue"
                        >
                          {previewRows.has(row.row_number) ? "Hide rendered preview" : "Show rendered preview"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRow(editingRow === row.row_number ? null : row.row_number)}
                          className="text-[11px] font-semibold text-brand-blue"
                        >
                          {editingRow === row.row_number ? "Cancel correction" : "Correct this record"}
                        </button>
                      </div>
                      {previewRows.has(row.row_number) && <AcademicRowPreview kind={kind} raw={row.raw} />}
                      {editingRow === row.row_number && (
                        <EditableRow
                          kind={kind}
                          row={row}
                          saving={rowSaving}
                          onSave={(fields) => handleRowCorrection(row.row_number, fields)}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {currentStep === 3 && summary && (
        <div className="hm-card flex max-w-xl flex-col gap-3 p-4">
          <h2 className="text-sm font-bold text-[var(--color-text)]">Import complete</h2>
          <div className="flex flex-wrap gap-2">
            <CountPill label="Committed" value={summary.committed} tone="good" />
            <CountPill label="Total staged" value={summary.staged} tone="neutral" />
            <CountPill label="Invalid" value={summary.invalid} tone={summary.invalid ? "bad" : "neutral"} />
            <CountPill label="Duplicates" value={summary.duplicates} tone={summary.duplicates ? "warn" : "neutral"} />
          </div>
          {summary.skipped_rows?.length > 0 && (
            <p className="text-xs text-[var(--color-text-muted)]">
              Skipped rows: {summary.skipped_rows.join(", ")} — these were not valid and were not imported.
            </p>
          )}
          <p className="text-xs text-[var(--color-text-muted)]">
            Everything imported is a <strong>draft</strong>. Review each record and publish it when it&apos;s ready.
          </p>
          <div className="flex gap-2">
            <Link href={listHref} className="hm-btn-primary text-xs">
              View {kind.title}
            </Link>
            <button type="button" onClick={startOver} className="hm-btn-outline text-xs">
              Import another file
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
