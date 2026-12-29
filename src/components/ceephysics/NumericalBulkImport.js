"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import SearchableSelect from "@/components/ceephysics/SearchableSelect";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import ExplanationPreview from "@/components/ceephysics/ExplanationPreview";
import MathFieldPreview from "@/components/ceephysics/MathFieldPreview";
import { sanitizeSvg } from "@/lib/contentBlocks";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

const STEPS = [
  { n: 1, label: "Choose chapter, topic & file" },
  { n: 2, label: "Preview, fix & confirm" },
  { n: 3, label: "Done" },
];

function EditableRow({ row, onSave, saving }) {
  const [fields, setFields] = useState({
    title: row.raw.title || "",
    question_text: row.raw.question_text || "",
    final_answer: row.raw.final_answer || "",
  });

  function set(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
      <input value={fields.title} onChange={(e) => set("title", e.target.value)} placeholder="Title" className="hm-input text-xs" />
      <textarea value={fields.question_text} onChange={(e) => set("question_text", e.target.value)} placeholder="Question text" className="hm-input text-xs" rows={2} />
      <textarea value={fields.final_answer} onChange={(e) => set("final_answer", e.target.value)} placeholder="Final answer (optional)" className="hm-input text-xs" rows={1} />
      <p className="text-[10px] text-[var(--color-text-muted)]">
        Diagram and written-solution-block fixes aren&apos;t editable here -- correct the JSON file and re-upload for those.
      </p>
      <button type="button" disabled={saving} onClick={() => onSave(fields)} className="hm-btn-primary self-start text-xs">
        {saving ? "Saving..." : "Save correction & re-validate"}
      </button>
    </div>
  );
}

function useGradeXiiChapters() {
  const [chapters, setChapters] = useState([]);
  useEffect(() => {
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ]).then(([units, subjects, allChapters]) => {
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
    });
  }, []);
  return chapters;
}

export default function NumericalBulkImport() {
  const chapters = useGradeXiiChapters();
  const chapterOptions = useMemo(() => chapters.map((c) => ({ id: c.id, label: c.label })), [chapters]);

  const [chapterId, setChapterId] = useState("");
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  // G12-5B (Phase 5B): batch-level provenance. The parse endpoint
  // (NumericalBulkImportParseView) has accepted content_origin since
  // Phase 3B and defaults it to "source_derived", but no admin screen
  // ever sent it -- so every numerical imported through this wizard
  // was stamped source-derived even when it was AI-generated. Same
  // default and same two options as AcademicBulkImport.
  const [contentOrigin, setContentOrigin] = useState("source_derived");
  const [file, setFile] = useState(null);

  const [batch, setBatch] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [editingRow, setEditingRow] = useState(null);
  const [rowSaving, setRowSaving] = useState(false);
  const [expandedRows, setExpandedRows] = useState(new Set());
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

  function changeChapter(value) {
    setChapterId(value);
    setTopic("");
    setSubtopic("");
  }

  function changeTopic(value) {
    setTopic(value);
    setSubtopic("");
  }

  const topicOptions = useMemo(() => topics.map((t) => ({ id: t.id, label: t.name })), [topics]);
  const subtopicOptions = useMemo(() => subtopics.map((s) => ({ id: s.id, label: s.name })), [subtopics]);

  function toggleExpanded(rowNumber) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber); else next.add(rowNumber);
      return next;
    });
  }

  function toggleRow(rowNumber) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber); else next.add(rowNumber);
      return next;
    });
  }

  async function handleParse(e) {
    e.preventDefault();
    if (!chapterId || !file) return;
    setBusy(true);
    setError("");
    try {
      const data = await ceephysicsUploadFields("/admin/grade12/numericals/bulk-import/parse/", "POST", {
        file, chapter: chapterId, topic: topic || undefined, subtopic: subtopic || undefined,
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
      const updated = await ceephysicsApi.patch(`/admin/grade12/numericals/bulk-import/${batch.id}/rows/${rowNumber}/`, fields);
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
      const result = await ceephysicsApi.post(`/admin/grade12/numericals/bulk-import/${batch.id}/confirm/`, {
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

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12/numericals" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Numerical Solutions</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Bulk Import Numericals</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        Give an AI tool the Numerical Import AI Authoring Guide plus a source Numerical Questions PDF; it returns a JSON file
        for one chapter/topic at a time. Imported numericals land as drafts -- review and publish them afterward, then add each
        numerical&apos;s YouTube video manually.
      </p>

      <div className="flex items-center gap-2 text-xs">
        {STEPS.map((s, i) => (
          <div key={s.n} className="flex items-center gap-2">
            <span
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
                s.n === currentStep ? "bg-brand-blue text-white"
                  : s.n < currentStep ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
              }`}
            >
              {s.n < currentStep ? "✓" : s.n}. {s.label}
            </span>
            {i < STEPS.length - 1 && <span className="text-[var(--color-text-muted)]">→</span>}
          </div>
        ))}
      </div>

      {summary && (
        <div className="hm-card flex items-center justify-between p-4 text-sm text-[var(--color-text)]">
          <span>
            Imported {summary.created} numerical(s) as drafts.{" "}
            {summary.skipped.length > 0 && `Skipped row(s): ${summary.skipped.join(", ")}.`}
          </span>
          <div className="flex gap-2">
            <Link href="/ceephysics/grade12/numericals" className="hm-btn-primary text-xs">View Numericals</Link>
            <button onClick={startOver} className="hm-btn-outline text-xs">Import another file</button>
          </div>
        </div>
      )}

      {!batch && !summary && (
        <form onSubmit={handleParse} className="hm-card flex flex-col gap-3 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Chapter (required)</label>
              <SearchableSelect value={chapterId} onChange={changeChapter} options={chapterOptions} emptyOptionLabel="Pick a chapter" placeholder="Pick a chapter" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Topic (optional)</label>
              <SearchableSelect value={topic} onChange={changeTopic} options={topicOptions} emptyOptionLabel="No topic" placeholder={chapterId ? "No topic" : "Pick a chapter first"} disabled={!chapterId} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Subtopic (optional)</label>
              <SearchableSelect value={subtopic} onChange={setSubtopic} options={subtopicOptions} emptyOptionLabel="No subtopic" placeholder={topic ? "No subtopic" : "Pick a topic first"} disabled={!topic} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Where did this content come from?</label>
            <select value={contentOrigin} onChange={(e) => setContentOrigin(e.target.value)} className="hm-input text-xs">
              <option value="source_derived">Source-derived -- written from supplied academic material</option>
              <option value="ai_practice">AI-generated practice content</option>
            </select>
            <p className="mt-1 text-[10px] text-[var(--color-text-muted)]">
              Kept with every record so AI practice content is never presented as authentic examination material.
              Only an administrator can mark a record as a verified NEB question, one at a time.
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Import file (.json)</label>
            <input type="file" accept=".json" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button type="submit" disabled={!chapterId || !file || busy} className="hm-btn-primary self-start text-xs">
            {busy ? "Parsing..." : "Upload & Preview"}
          </button>
        </form>
      )}

      {batch && (
        <div className="flex flex-col gap-3">
          <div className="hm-card flex items-center justify-between p-4">
            <div>
              <p className="text-sm text-[var(--color-text)]">
                {batch.rows.filter((r) => r.valid).length} valid, {batch.rows.filter((r) => !r.valid).length} invalid --
                select which rows to import.
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                Will be classified as: {batch.chapter_name}
                {batch.topic_name && ` › ${batch.topic_name}`}
                {batch.subtopic_name && ` › ${batch.subtopic_name}`}
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={handleConfirm} disabled={busy || selected.size === 0} className="hm-btn-primary text-xs">
                {busy ? "Importing..." : `Import ${selected.size} selected`}
              </button>
              <button onClick={startOver} className="hm-btn-outline text-xs">Cancel</button>
            </div>
          </div>
          {error && <p className="text-xs text-brand-red">{error}</p>}

          {batch.rows.map((row) => (
            <div key={row.row_number} className={`hm-card p-4 ${!row.valid ? "border border-brand-red" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" disabled={!row.valid} checked={selected.has(row.row_number)} onChange={() => toggleRow(row.row_number)} />
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-text-muted)]">Row {row.row_number}</p>
                    <MixedMathText as="p" html={String(row.raw.title || "(untitled)")} className="text-sm font-semibold text-[var(--color-text)]" />
                    <MixedMathText html={row.raw.question_text} className="text-sm text-[var(--color-text)]" />
                  </div>
                </label>
                <div className="flex items-center gap-2">
                  {row.raw.written_solution_blocks?.length > 0 && (
                    <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold text-brand-blue">
                      {row.raw.written_solution_blocks.length} solution block(s)
                    </span>
                  )}
                  {!row.valid && <span className="rounded-full bg-brand-red-light px-2.5 py-1 text-[10px] font-bold uppercase text-brand-red">Invalid</span>}
                  <button type="button" className="hm-btn-outline text-xs" onClick={() => toggleExpanded(row.row_number)}>
                    {expandedRows.has(row.row_number) ? "Hide preview" : "Preview"}
                  </button>
                  {!row.valid && (
                    <button type="button" className="hm-btn-outline text-xs" onClick={() => setEditingRow(editingRow === row.row_number ? null : row.row_number)}>
                      {editingRow === row.row_number ? "Close" : "Fix"}
                    </button>
                  )}
                </div>
              </div>

              {expandedRows.has(row.row_number) && (
                <div className="mt-2 rounded-lg border border-[var(--color-border)] p-3">
                  {row.raw.diagram_svg && (
                    <MixedMathText as="div" html={sanitizeSvg(row.raw.diagram_svg)} className="mb-2 flex justify-center [&_svg]:h-auto [&_svg]:max-w-full [&_svg]:max-h-80 [&_svg]:w-auto" />
                  )}
                  {/* G12-5B: MixedMathText alone renders with
                      throwOnError:false, so an unsupported macro degrades
                      to red KaTeX text and a wrong-but-renderable exponent
                      shows no signal at all. MathFieldPreview adds the raw
                      source beside the rendered form plus an explicit
                      warning, without changing either value. */}
                  <div className="mb-2 flex flex-col gap-2">
                    <MathFieldPreview label="Question" value={row.raw.question_text} mode="prose" />
                    <MathFieldPreview label="Final answer" value={row.raw.final_answer} mode="prose" />
                  </div>
                  {row.raw.written_solution_blocks?.length > 0 && (
                    <ExplanationPreview blocks={row.raw.written_solution_blocks} title="Student preview" />
                  )}
                </div>
              )}

              {row.errors.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-xs text-brand-red">
                  {row.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}

              {editingRow === row.row_number && (
                <EditableRow row={row} saving={rowSaving} onSave={(fields) => handleRowCorrection(row.row_number, fields)} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
