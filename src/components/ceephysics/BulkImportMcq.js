"use client";

import Link from "next/link";
import { useState } from "react";
import { ceephysicsApi, ceephysicsUploadFields, ceephysicsDownload } from "@/lib/ceephysicsApi";
import DuplicateComparisonDialog from "@/components/ceephysics/DuplicateComparisonDialog";
import { ExplanationBlockPreview } from "@/components/ceephysics/ExplanationPreview";
import MathFieldPreview from "@/components/ceephysics/MathFieldPreview";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { supportsContentOrigin as destinationSupportsContentOrigin } from "@/components/ceephysics/importDestinations";

function rowAsInlineQuestion(row) {
  const correctIndex = Number(row.raw.correct_option) - 1;
  return {
    text: row.raw.question_text || "",
    explanation: row.raw.explanation || "",
    explanation_blocks: row.raw.explanation_blocks || [],
    options: [1, 2, 3, 4].map((n, i) => ({
      id: `pending-${n}`, text: row.raw[`option_${n}`] || "", is_correct: i === correctIndex,
    })),
  };
}

// Shared by all four bulk-import entry points -- qbank/pyq's own pages
// (legacy multi-container CSV, unchanged since CP-05/06) and the new
// lecture/QAD entry points (CP-21, 2026-12-06), which always pass a
// containerId and therefore use the single-container-per-batch mode:
// one Chapter/ExamYear/Lecture/QadSet picked up front, so the uploaded
// file (CSV or .docx) is pure question content, no container columns.
const LEGACY_CSV_TEMPLATES = {
  qbank: {
    header: 'subject,chapter,question_text,option_1,option_2,option_3,option_4,correct_option,explanation,marks,negative_marks,question_type,year',
    filename: 'qbank-bulk-upload-template.csv',
  },
  pyq: {
    header: 'exam_board,exam_year,question_text,option_1,option_2,option_3,option_4,correct_option,explanation,marks,negative_marks,question_type',
    filename: 'pyq-bulk-upload-template.csv',
  },
};
const SINGLE_CONTAINER_CSV_HEADER = 'question_text,option_1,option_2,option_3,option_4,correct_option,explanation,marks,negative_marks,question_type,year';

const DESTINATION_LABELS = {
  qbank: 'QBank chapter', pyq: 'Physics PYQ exam year', lecture: 'lecture', qad: 'QAD set',
};

function downloadCsvTemplate(destination, hasContainerId) {
  const useLegacy = !hasContainerId && LEGACY_CSV_TEMPLATES[destination];
  const header = useLegacy ? LEGACY_CSV_TEMPLATES[destination].header : SINGLE_CONTAINER_CSV_HEADER;
  const filename = useLegacy ? LEGACY_CSV_TEMPLATES[destination].filename : `${destination}-bulk-upload-template.csv`;
  const blob = new Blob([`${header}\n`], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function EditableRow({ row, onSave, saving }) {
  const isLegacyChapter = 'subject' in row.raw && 'chapter' in row.raw;
  const isLegacyPyq = 'exam_board' in row.raw && 'exam_year' in row.raw;
  const [fields, setFields] = useState({
    question_text: row.raw.question_text || "",
    option_1: row.raw.option_1 || "", option_2: row.raw.option_2 || "",
    option_3: row.raw.option_3 || "", option_4: row.raw.option_4 || "",
    correct_option: String(row.raw.correct_option || ""),
    explanation: row.raw.explanation || "",
    ...(isLegacyChapter ? { subject: row.raw.subject || "", chapter: row.raw.chapter || "" } : {}),
    ...(isLegacyPyq ? { exam_board: row.raw.exam_board || "", exam_year: row.raw.exam_year || "" } : {}),
  });

  function set(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
      {isLegacyChapter && (
        <div className="flex gap-2">
          <input value={fields.subject} onChange={(e) => set("subject", e.target.value)} placeholder="Subject" className="hm-input text-xs" />
          <input value={fields.chapter} onChange={(e) => set("chapter", e.target.value)} placeholder="Chapter" className="hm-input text-xs" />
        </div>
      )}
      {isLegacyPyq && (
        <div className="flex gap-2">
          <input value={fields.exam_board} onChange={(e) => set("exam_board", e.target.value)} placeholder="Exam board" className="hm-input text-xs" />
          <input value={fields.exam_year} onChange={(e) => set("exam_year", e.target.value)} placeholder="Exam year" className="hm-input text-xs" />
        </div>
      )}
      <textarea value={fields.question_text} onChange={(e) => set("question_text", e.target.value)} placeholder="Question text" className="hm-input text-xs" rows={2} />
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-2">
          <input type="radio" name={`correct-${row.row_number}`} checked={fields.correct_option === String(i)}
            onChange={() => set("correct_option", String(i))} />
          <input value={fields[`option_${i}`]} onChange={(e) => set(`option_${i}`, e.target.value)}
            placeholder={`Option ${i}`} className="hm-input flex-1 text-xs" />
        </div>
      ))}
      <textarea value={fields.explanation} onChange={(e) => set("explanation", e.target.value)} placeholder="Explanation (optional)" className="hm-input text-xs" rows={1} />
      <button type="button" disabled={saving} onClick={() => onSave(fields)} className="hm-btn-primary self-start text-xs">
        {saving ? "Saving..." : "Save correction & re-validate"}
      </button>
    </div>
  );
}

export default function BulkImportMcq({ destination, title, containerId, containerLabel, unifiedChapterId, topicId, subtopicId }) {
  const [file, setFile] = useState(null);
  // G12-5B (Phase 5B): batch-level academic provenance. BulkImportParseView
  // has accepted content_origin since Phase 3B and defaults it to
  // "source_derived", but no admin screen ever sent it -- so every MCQ
  // imported here was stamped source-derived even when AI-generated. Same
  // default and same two options as AcademicBulkImport; "verified_neb" is
  // deliberately absent, and the backend refuses it from an import anyway.
  // Offered only on the destinations listed in
  // importDestinations.js -- never on PYQ.
  const supportsContentOrigin = destinationSupportsContentOrigin(destination);
  const [contentOrigin, setContentOrigin] = useState("source_derived");
  const [batch, setBatch] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [editingRow, setEditingRow] = useState(null);
  const [rowSaving, setRowSaving] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);
  const [compareRow, setCompareRow] = useState(null); // {row, candidateId}
  const [expandedPreviewRows, setExpandedPreviewRows] = useState(new Set());
  // QB-DUP Phase 1: a duplicate row is no longer just "invalid". It
  // carries its own decision -- 'skip' (default) or 'keep_both' -- and
  // the three statuses can be filtered independently.
  const [rowActions, setRowActions] = useState({}); // {row_number: 'skip'|'keep_both'}
  const [statusFilter, setStatusFilter] = useState("all");

  function rowStatus(row) {
    // Derived, not read straight through, so this keeps working against a
    // backend that predates the `status` field.
    return row.status || (row.valid ? "valid" : "invalid");
  }

  function actionFor(row) {
    return rowActions[row.row_number] || row.action || "skip";
  }

  /** Which decisions mean "send this row to the server". Keep both and
   * Replace both act; only Skip does nothing. The decision drives the
   * selection so the admin does not have to tick a box as well -- and so
   * a chosen Replace cannot be silently dropped by being left out of
   * row_numbers. */
  function actionActs(action) {
    return action === "keep_both" || action === "replace";
  }

  function setRowAction(rowNumber, action) {
    setRowActions((prev) => ({ ...prev, [rowNumber]: action }));
    setSelected((prev) => {
      const next = new Set(prev);
      if (actionActs(action)) next.add(rowNumber); else next.delete(rowNumber);
      return next;
    });
  }

  function setAllDuplicateActions(action) {
    if (!batch) return;
    let duplicates = batch.rows.filter((r) => rowStatus(r) === "duplicate");
    // Bulk Replace only applies where there is a saved question to
    // replace; an in-file duplicate has none, so it keeps its own
    // decision rather than being given one that cannot be carried out.
    if (action === "replace") duplicates = duplicates.filter((r) => r.duplicate_of?.question_id);
    setRowActions((prev) => {
      const next = { ...prev };
      duplicates.forEach((r) => { next[r.row_number] = action; });
      return next;
    });
    setSelected((prev) => {
      const next = new Set(prev);
      duplicates.forEach((r) => {
        if (actionActs(action)) next.add(r.row_number); else next.delete(r.row_number);
      });
      return next;
    });
  }

  function togglePreview(rowNumber) {
    setExpandedPreviewRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber); else next.add(rowNumber);
      return next;
    });
  }

  async function handleParse(e) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    setSummary(null);
    try {
      const data = await ceephysicsUploadFields("/admin/qbank/bulk-import/parse/", "POST", {
        file, destination, container_id: containerId || undefined,
        unified_chapter: unifiedChapterId || undefined, topic: topicId || undefined, subtopic: subtopicId || undefined,
        // `undefined` is dropped by ceephysicsUploadFields, so a PYQ
        // upload carries no content_origin key at all and the endpoint's
        // own default applies -- its payload is unchanged by this work.
        content_origin: supportsContentOrigin ? contentOrigin : undefined,
      });
      setBatch(data);
      // Only `valid` rows are preselected. Duplicates start unselected
      // because Skip is their default -- an import must never silently
      // create a second copy of existing content.
      setSelected(new Set(data.rows.filter((r) => r.valid).map((r) => r.row_number)));
      setRowActions({});
      setStatusFilter("all");
    } catch (err) {
      setError(err.message || "Couldn't parse this file.");
    } finally {
      setBusy(false);
    }
  }

  function toggleRow(rowNumber) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber); else next.add(rowNumber);
      return next;
    });
  }

  async function handleRowCorrection(rowNumber, fields) {
    setRowSaving(true);
    setError("");
    try {
      const updatedRow = await ceephysicsApi.patch(`/admin/qbank/bulk-import/${batch.id}/rows/${rowNumber}/`, fields);
      setBatch((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => (r.row_number === rowNumber ? updatedRow : r)),
        valid_count: prev.rows.filter((r) => (r.row_number === rowNumber ? updatedRow.valid : r.valid)).length,
        invalid_count: prev.rows.filter((r) => (r.row_number === rowNumber ? !updatedRow.valid : !r.valid)).length,
      }));
      if (updatedRow.valid) {
        setSelected((prev) => new Set(prev).add(rowNumber));
      }
      // A correction can turn a duplicate into a valid row or vice versa,
      // so any decision made about the old version is no longer meaningful.
      setRowActions((prev) => {
        const next = { ...prev };
        delete next[rowNumber];
        return next;
      });
      if (!updatedRow.valid) {
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(rowNumber);
          return next;
        });
      }
      setEditingRow(null);
    } catch (err) {
      setError(err.message || "Couldn't save that correction.");
    } finally {
      setRowSaving(false);
    }
  }

  async function handleConfirm() {
    // Guard against a double-click importing twice (2026-12-09): the
    // backend's own confirm endpoint is already idempotent (a repeat
    // confirm of the same batch creates 0, not a duplicate --
    // test_confirming_the_same_batch_twice_does_not_duplicate), but
    // this stops the second click from even firing, rather than
    // relying only on the backend to absorb it silently.
    if (busy) return;
    setBusy(true);
    setError("");
    const batchId = batch.id;
    try {
      // QB-DUP Phase 1: the per-row decisions travel with the confirm, and
      // the server re-checks every duplicate against the database before
      // importing -- this payload is a request, not the final verdict.
      const result = await ceephysicsApi.post(`/admin/qbank/bulk-import/${batchId}/confirm/`, {
        row_numbers: Array.from(selected),
        actions: Object.fromEntries(
          batch.rows
            .filter((r) => rowStatus(r) === "duplicate")
            .map((r) => [r.row_number, actionFor(r)]),
        ),
      });
      setSummary({ ...result, batchId });
      setBatch(null);
      setFile(null);
    } catch (err) {
      setError(err.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  // Bulk Import Centre, step indicator (item 12, 2026-12-09): the
  // real workflow this page has always driven is three screens --
  // choose a file, preview/fix/check duplicates/confirm, then a done
  // summary -- made explicit here as a step bar so the page reads as
  // a guided wizard rather than one monolithic form. Matches the
  // actual three screens this component renders; doesn't invent
  // additional steps beyond what it actually does.
  // Counted from the rows rather than read from batch.duplicate_count so
  // they stay correct after an inline "Fix" re-validates a row.
  const duplicateCount = batch ? batch.rows.filter((r) => rowStatus(r) === "duplicate").length : 0;
  const errorCount = batch ? batch.rows.filter((r) => rowStatus(r) === "invalid").length : 0;
  // QB-DUP Phase 3: how many duplicates could actually be replaced --
  // an in-file duplicate clashes with another row in this upload, so
  // there is no saved question for Replace to rewrite.
  const replaceableCount = batch
    ? batch.rows.filter((r) => rowStatus(r) === "duplicate" && r.duplicate_of?.question_id).length
    : 0;
  const visibleRows = batch
    ? batch.rows.filter((r) => statusFilter === "all" || rowStatus(r) === statusFilter)
    : [];

  const currentStep = summary ? 3 : batch ? 2 : 1;
  const STEPS = [
    { n: 1, label: "Choose file" },
    { n: 2, label: "Preview, fix & confirm" },
    { n: 3, label: "Done" },
  ];

  const helpText = containerId
    ? `Every question in this file will be added to this ${DESTINATION_LABELS[destination]} (${containerLabel || `#${containerId}`}). Imported questions land unpublished -- review and publish them afterward. A .zip with a questions.json manifest (plus any referenced SVG/image files) can also carry full explanation_blocks content; images/diagrams only upload once you confirm the import.`
    : "Subject and chapter (or exam board and year) names must already exist. Imported questions land unpublished -- review and publish them after import.";

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">{title}</h1>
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
      <p className="text-xs text-[var(--color-text-muted)]">{helpText}</p>
      <div className="flex gap-2">
        <button onClick={() => downloadCsvTemplate(destination, Boolean(containerId))} className="hm-btn-outline self-start text-xs">
          Download CSV template
        </button>
        <button
          onClick={() => ceephysicsDownload("/admin/qbank/bulk-import/docx-template/", "bulk-mcq-import-template.docx").catch((err) => setError(err.message))}
          className="hm-btn-outline self-start text-xs"
        >
          Download Word (.docx) template
        </button>
      </div>

      {!batch && (
        <form onSubmit={handleParse} className="hm-card flex flex-col gap-3 p-4">
          {supportsContentOrigin && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Where did this content come from?</label>
              <select value={contentOrigin} onChange={(e) => setContentOrigin(e.target.value)} className="hm-input text-xs">
                <option value="source_derived">Source-derived -- written from supplied academic material</option>
                <option value="ai_practice">AI-generated practice content</option>
              </select>
              <p className="mt-1 text-[10px] text-[var(--color-text-muted)]">
                Kept with every question so AI practice content is never presented as authentic examination material.
                Only an administrator can mark a question as a verified NEB question, one at a time.
              </p>
            </div>
          )}
          <input type="file" accept=".csv,.docx,.zip,.json" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button type="submit" disabled={!file || busy} className="hm-btn-primary self-start text-xs">
            {busy ? "Parsing..." : "Upload & Preview"}
          </button>
        </form>
      )}

      {summary && (
        <div className="hm-card flex flex-col gap-2 p-4 text-sm text-[var(--color-text)]">
          <div className="flex items-center justify-between">
            <span>
              Imported {summary.created} question(s).{" "}
              {/* QB-DUP Phase 3: replacements are counted separately from
                  imports -- a replaced question is not a new one, and
                  reporting it as "imported" would overstate what the
                  upload added to the library. */}
              {summary.replaced > 0
                && `Replaced ${summary.replaced} existing question(s)${
                  summary.replaced_rows?.length ? ` (row(s) ${summary.replaced_rows.join(", ")})` : ""
                }. `}
              {summary.skipped.length > 0 && `Skipped row(s): ${summary.skipped.join(", ")}. `}
              {/* QB-DUP Phase 1: duplicates skipped are reported separately
                  from rows skipped for other reasons, and come from the
                  server's own re-check -- so a row that became a duplicate
                  after the preview is accounted for here, not silently. */}
              {summary.duplicates_skipped?.length > 0
                && `Skipped as duplicates: row(s) ${summary.duplicates_skipped.join(", ")}.`}
            </span>
            <button onClick={() => setSummary(null)} className="hm-btn-outline text-xs">Start a new import</button>
          </div>
          {/* A requested action the server could not carry out -- most
              often a Replace whose target question was trashed or edited
              between the preview and the confirm. Shown rather than
              folded into "skipped", because the admin asked for something
              specific and it did not happen. */}
          {summary.failed?.length > 0 && (
            <ul className="flex flex-col gap-1">
              {summary.failed.map((f) => (
                <li key={f.row_number} className="rounded bg-brand-red/10 px-2 py-1 text-xs text-brand-red">
                  Row {f.row_number}: {
                    f.reason === "no_existing_question_to_replace"
                      ? "nothing to replace — no saved question matched this row at import time."
                      : f.reason === "unresolved_chapter"
                        /* The lecture's chapter stopped resolving to a single
                           QBank chapter between the preview and the confirm.
                           Reported rather than guessed at -- filing questions
                           under the wrong chapter is the bug this check exists
                           to prevent. */
                        ? "this lecture's chapter no longer maps to exactly one QBank chapter, so there is nowhere to file the question. Re-check the chapter linkage and import again."
                        : f.reason.replaceAll("_", " ")
                  }
                </li>
              ))}
            </ul>
          )}
          {summary.created > 0 && (
            <div className="flex gap-2">
              {/* Destination-aware "review uploaded MCQs" link (owner
                  report, 2026-12-26): this used to always point at the
                  QBank Library regardless of destination, so a PYQ
                  import landed an admin in the wrong section instead of
                  back on the exam year they just uploaded into. */}
              <Link
                href={destination === "pyq" && containerId
                  ? `/ceephysics/pyq/years/${containerId}?import_batch=${summary.batchId}`
                  : `/ceephysics/qbank/library?import_batch=${summary.batchId}`}
                className="hm-btn-primary text-xs"
              >
                View imported questions
              </Link>
              <Link href={`/ceephysics/qbank/review-queue?import_batch=${summary.batchId}`} className="hm-btn-outline text-xs">
                Begin academic review
              </Link>
            </div>
          )}
        </div>
      )}

      {batch && (
        <div className="flex flex-col gap-3">
          <div className="hm-card flex items-center justify-between p-4">
            <div>
              <p className="text-sm text-[var(--color-text)]">
                {batch.valid_count} valid,{" "}
                <span className="font-semibold text-brand-amber">{duplicateCount} duplicate</span>,{" "}
                <span className="font-semibold text-brand-red">{errorCount} invalid</span>
                {" "}-- select which rows to import.
              </p>
              {(batch.topic_name || batch.unified_chapter_name) && (
                <p className="text-xs text-[var(--color-text-muted)]">
                  Will be classified as: {batch.unified_chapter_name}
                  {batch.topic_name && ` / ${batch.topic_name}`}
                  {batch.subtopic_name && ` / ${batch.subtopic_name}`}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button onClick={handleConfirm} disabled={busy || selected.size === 0} className="hm-btn-primary text-xs">
                {busy ? "Importing..." : `Import ${selected.size} selected`}
              </button>
              <button onClick={() => setBatch(null)} className="hm-btn-outline text-xs">Cancel</button>
            </div>
          </div>
          {error && <p className="text-xs text-brand-red">{error}</p>}

          {/* Filters + bulk duplicate actions. Shown only when there is
              something to filter, so a clean file keeps the simpler
              screen it has today. */}
          {(duplicateCount > 0 || errorCount > 0) && (
            <div className="hm-card flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { key: "all", label: `All (${batch.rows.length})` },
                  { key: "valid", label: `Valid (${batch.valid_count})` },
                  { key: "duplicate", label: `Duplicate (${duplicateCount})` },
                  { key: "invalid", label: `Invalid (${errorCount})` },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={statusFilter === f.key ? "hm-btn-primary text-xs" : "hm-btn-outline text-xs"}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {duplicateCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--color-text-muted)]">All {duplicateCount} duplicates:</span>
                  <button type="button" className="hm-btn-outline text-xs" onClick={() => setAllDuplicateActions("skip")}>
                    Skip
                  </button>
                  <button type="button" className="hm-btn-outline text-xs" onClick={() => setAllDuplicateActions("keep_both")}>
                    Keep both
                  </button>
                  {replaceableCount > 0 && (
                    <button type="button" className="hm-btn-outline text-xs" onClick={() => setAllDuplicateActions("replace")}>
                      Replace existing{replaceableCount < duplicateCount ? ` (${replaceableCount})` : ""}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {visibleRows.length === 0 && (
            <p className="text-xs text-[var(--color-text-muted)]">No rows with this status.</p>
          )}

          {visibleRows.map((row) => (
            <div key={row.row_number} className={`hm-card p-4 ${
              rowStatus(row) === "invalid" ? "border border-brand-red"
                : rowStatus(row) === "duplicate" ? "border border-brand-amber" : ""
            }`}>
              <div className="flex items-start justify-between gap-3">
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" disabled={!row.valid}
                    checked={selected.has(row.row_number)} onChange={() => toggleRow(row.row_number)} />
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-text-muted)]">Row {row.row_number}</p>
                    <MixedMathText html={row.raw.question_text} className="text-sm text-[var(--color-text)]" />
                  </div>
                </label>
                <div className="flex items-center gap-2">
                  {row.raw.explanation_blocks?.length > 0 && (
                    <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold text-brand-blue">
                      {row.raw.explanation_blocks.length} explanation block(s)
                    </span>
                  )}
                  {rowStatus(row) === "duplicate" && (
                    <span className="rounded-full bg-brand-amber-light px-2.5 py-1 text-[10px] font-bold uppercase text-brand-amber">Duplicate</span>
                  )}
                  {rowStatus(row) === "invalid" && (
                    <span className="rounded-full bg-brand-red-light px-2.5 py-1 text-[10px] font-bold uppercase text-brand-red">Invalid</span>
                  )}
                  <button type="button" className="hm-btn-outline text-xs" onClick={() => togglePreview(row.row_number)}>
                    {expandedPreviewRows.has(row.row_number) ? "Hide preview" : "Preview"}
                  </button>
                  {!row.valid && (
                    <button type="button" className="hm-btn-outline text-xs"
                      onClick={() => setEditingRow(editingRow === row.row_number ? null : row.row_number)}>
                      {editingRow === row.row_number ? "Close" : "Fix"}
                    </button>
                  )}
                </div>
              </div>
              {expandedPreviewRows.has(row.row_number) && (
                <div className="mt-2 rounded-lg border border-[var(--color-border)] p-3">
                  {/* G12-5B: the row's own maths, with raw source beside the
                      rendered form and an explicit warning for anything the
                      student app cannot render. The compact option list below
                      stays as it was -- it is what shows which option is
                      correct, which this panel deliberately does not duplicate. */}
                  <div className="mb-3 flex flex-col gap-2">
                    <MathFieldPreview label="Question" value={row.raw.question_text} mode="prose" />
                    {[1, 2, 3, 4].map((n) => (
                      <MathFieldPreview key={n} label={`Option ${n}`} value={row.raw[`option_${n}`]} mode="prose" />
                    ))}
                    {!row.raw.explanation_blocks?.length && (
                      <MathFieldPreview label="Explanation" value={row.raw.explanation} mode="prose" />
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    {[1, 2, 3, 4].map((n) => (
                      <p key={n} className={`flex items-start gap-1 text-xs ${String(row.raw.correct_option) === String(n) ? "font-semibold text-brand-green" : "text-[var(--color-text-muted)]"}`}>
                        <span>{String(row.raw.correct_option) === String(n) ? "✓" : "—"}</span>
                        <MixedMathText html={row.raw[`option_${n}`]} />
                      </p>
                    ))}
                  </div>
                  {/* content_blocks.py's effective_explanation_blocks() treats
                      explanation_blocks as authoritative when present, falling
                      back to the legacy `explanation` string only when it's
                      absent -- mirrored here (same as DuplicateComparisonDialog
                      already does) so the preview doesn't show both the
                      structured blocks and the plain legacy text for the same
                      explanation. */}
                  {row.raw.explanation_blocks?.length > 0 ? (
                    <div className="mt-2 flex flex-col gap-2">
                      {row.raw.explanation_blocks.map((block) => <ExplanationBlockPreview key={block.id} block={block} />)}
                    </div>
                  ) : (
                    row.raw.explanation && <MixedMathText html={row.raw.explanation} className="mt-2 block text-xs text-[var(--color-text)]" />
                  )}
                </div>
              )}
              {row.errors.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-xs text-brand-red">
                  {row.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
              {/* QB-DUP: the duplicate's own decision. Phase 3 (2026-12-28)
                  adds Replace, which rewrites the existing question in
                  place -- same id, same published status, old version kept
                  in its history, past student results untouched. "Delete
                  existing" is still deliberately absent: it is the one
                  action from the owner's original list that destroys
                  content instead of versioning it, and it has no approved
                  phase. Replace is offered only against a saved question;
                  a row that clashes with another row in the same file has
                  nothing to replace. */}
              {rowStatus(row) === "duplicate" && (
                <div className="mt-2 rounded-lg bg-brand-amber-light px-3 py-2 text-xs text-brand-amber">
                  <p className="font-semibold">
                    {row.duplicate_of_row
                      ? `Same question text as row ${row.duplicate_of_row} in this file.`
                      : `Already exists in this destination as #${row.duplicate_of?.question_id}${
                        row.duplicate_of?.is_active ? " (live for students)" : " (not published)"
                      }.`}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {[
                      { key: "skip", label: "Skip" },
                      { key: "keep_both", label: "Keep both" },
                      ...(row.duplicate_of?.question_id ? [{ key: "replace", label: "Replace existing" }] : []),
                    ].map((choice) => (
                      <button
                        key={choice.key}
                        type="button"
                        onClick={() => setRowAction(row.row_number, choice.key)}
                        className={actionFor(row) === choice.key ? "hm-btn-primary text-xs" : "hm-btn-outline text-xs"}
                      >
                        {choice.label}
                      </button>
                    ))}
                    {row.duplicate_of?.question_id && (
                      <button
                        type="button"
                        onClick={() => setCompareRow({ row, candidateId: row.duplicate_of.question_id })}
                        className="hm-btn-outline text-xs"
                      >
                        Compare
                      </button>
                    )}
                    <span className="text-[10px] italic">
                      {actionFor(row) === "keep_both" && "Will be imported as a second copy."}
                      {actionFor(row) === "replace"
                        && `Will rewrite #${row.duplicate_of?.question_id} in place, keeping its id, its published status and every recorded attempt.`}
                      {actionFor(row) === "skip" && "Will not be imported (default)."}
                    </span>
                  </div>
                  {actionFor(row) === "replace" && row.duplicate_of?.is_active && (
                    <p className="mt-1 rounded bg-brand-red/10 px-2 py-1 text-[11px] font-semibold text-brand-red">
                      #{row.duplicate_of.question_id} is published — students will see the replacement immediately.
                    </p>
                  )}
                </div>
              )}
              {row.possible_duplicates?.length > 0 && (
                <div className="mt-2 rounded-lg bg-brand-amber-light px-3 py-2 text-xs text-brand-amber">
                  <p className="font-semibold">
                    Possibly similar to {row.possible_duplicates.length} existing question(s) -- review before importing, not blocked:
                  </p>
                  <ul className="mt-1 list-inside list-disc">
                    {row.possible_duplicates.map((d) => (
                      <li key={d.question_id}>
                        #{d.question_id} ({d.match_type.replaceAll("_", " ")}): {d.text}{" "}
                        <button type="button" onClick={() => setCompareRow({ row, candidateId: d.question_id })} className="font-semibold underline">
                          Compare side-by-side
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {editingRow === row.row_number && (
                <EditableRow row={row} saving={rowSaving} onSave={(fields) => handleRowCorrection(row.row_number, fields)} />
              )}
            </div>
          ))}
        </div>
      )}
      {compareRow && (
        <DuplicateComparisonDialog
          questionAInline={rowAsInlineQuestion(compareRow.row)}
          questionBId={compareRow.candidateId}
          onClose={() => setCompareRow(null)}
        />
      )}
    </div>
  );
}
