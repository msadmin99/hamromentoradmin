"use client";

import { useState } from "react";
import { ceephysicsApi, ceephysicsUploadFields, ceephysicsDownload } from "@/lib/ceephysicsApi";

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

export default function BulkImportMcq({ destination, title, containerId, containerLabel }) {
  const [file, setFile] = useState(null);
  const [batch, setBatch] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [editingRow, setEditingRow] = useState(null);
  const [rowSaving, setRowSaving] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleParse(e) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    setSummary(null);
    try {
      const data = await ceephysicsUploadFields("/admin/qbank/bulk-import/parse/", "POST", {
        file, destination, container_id: containerId || undefined,
      });
      setBatch(data);
      setSelected(new Set(data.rows.filter((r) => r.valid).map((r) => r.row_number)));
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
      setEditingRow(null);
    } catch (err) {
      setError(err.message || "Couldn't save that correction.");
    } finally {
      setRowSaving(false);
    }
  }

  async function handleConfirm() {
    setBusy(true);
    setError("");
    try {
      const result = await ceephysicsApi.post(`/admin/qbank/bulk-import/${batch.id}/confirm/`, {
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

  const helpText = containerId
    ? `Every question in this file will be added to this ${DESTINATION_LABELS[destination]} (${containerLabel || `#${containerId}`}). Imported questions land unpublished -- review and publish them afterward.`
    : "Subject and chapter (or exam board and year) names must already exist. Imported questions land unpublished -- review and publish them after import.";

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">{title}</h1>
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
          <input type="file" accept=".csv,.docx" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button type="submit" disabled={!file || busy} className="hm-btn-primary self-start text-xs">
            {busy ? "Parsing..." : "Upload & Preview"}
          </button>
        </form>
      )}

      {summary && (
        <div className="hm-card p-4 text-sm text-[var(--color-text)]">
          Imported {summary.created} question(s).{" "}
          {summary.skipped.length > 0 && `Skipped row(s): ${summary.skipped.join(", ")}.`}
        </div>
      )}

      {batch && (
        <div className="flex flex-col gap-3">
          <div className="hm-card flex items-center justify-between p-4">
            <p className="text-sm text-[var(--color-text)]">
              {batch.valid_count} valid, {batch.invalid_count} invalid -- select which rows to import.
            </p>
            <div className="flex gap-2">
              <button onClick={handleConfirm} disabled={busy || selected.size === 0} className="hm-btn-primary text-xs">
                {busy ? "Importing..." : `Import ${selected.size} selected`}
              </button>
              <button onClick={() => setBatch(null)} className="hm-btn-outline text-xs">Cancel</button>
            </div>
          </div>
          {error && <p className="text-xs text-brand-red">{error}</p>}

          {batch.rows.map((row) => (
            <div key={row.row_number} className={`hm-card p-4 ${!row.valid ? "border border-brand-red" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" disabled={!row.valid}
                    checked={selected.has(row.row_number)} onChange={() => toggleRow(row.row_number)} />
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-text-muted)]">Row {row.row_number}</p>
                    <p className="text-sm text-[var(--color-text)]">{row.raw.question_text}</p>
                  </div>
                </label>
                <div className="flex items-center gap-2">
                  {!row.valid && <span className="rounded-full bg-brand-red-light px-2.5 py-1 text-[10px] font-bold uppercase text-brand-red">Invalid</span>}
                  {!row.valid && (
                    <button type="button" className="hm-btn-outline text-xs"
                      onClick={() => setEditingRow(editingRow === row.row_number ? null : row.row_number)}>
                      {editingRow === row.row_number ? "Close" : "Fix"}
                    </button>
                  )}
                </div>
              </div>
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
