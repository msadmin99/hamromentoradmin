"use client";

import { useState } from "react";
import { ceephysicsApi, ceephysicsDownload, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

// Shared by qbank/bulk-import and pyq/bulk-import (CP-05, 2026-12-05):
// the backend's bulk_import.py picks its container (chapter vs
// exam_year) from which columns the file's header has, so the upload
// -> preview -> confirm flow itself never changes -- only the
// template/help text differs between the two entry points.
//
// CP-20 (2026-12-06, owner-authorized: "bulk import system of MCQs ...
// as in DrGutka"): added .xlsx alongside the original .csv -- the CSV
// template stays a client-built blob (no images possible in CSV, so
// there's nothing the backend needs to generate); the Excel template
// is generated server-side (qbank/bulk_import_xlsx.py) because it
// needs real *_image columns laid out in the exact order the parser
// expects them back.
const TEMPLATES = {
  chapter: {
    header: 'subject,chapter,question_text,option_1,option_2,option_3,option_4,correct_option,explanation,marks,negative_marks,question_type,year',
    filename: 'qbank-bulk-upload-template.csv',
    helpText: "Subject and chapter names must already exist (create them under QBank first). Imported questions land unpublished -- review and publish them from the chapter's question list after import. Excel (.xlsx) uploads can also carry a question/option/explanation diagram as an embedded picture in its *_image column.",
  },
  pyq: {
    header: 'exam_board,exam_year,question_text,option_1,option_2,option_3,option_4,correct_option,explanation,marks,negative_marks,question_type',
    filename: 'pyq-bulk-upload-template.csv',
    helpText: "Exam board and year must already exist (add the year under Physics PYQs first). Imported questions land unpublished -- review and publish them from that year's question list after import. Excel (.xlsx) uploads can also carry a question/option/explanation diagram as an embedded picture in its *_image column.",
  },
};

function downloadCsvTemplate(mode) {
  const { header, filename } = TEMPLATES[mode];
  const blob = new Blob([`${header}\n`], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function downloadExcelTemplate(mode, setError) {
  try {
    const blob = await ceephysicsDownload(`/admin/qbank/bulk-import/template/${mode}/`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mode}-bulk-upload-template.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    setError(err.message || "Couldn't download the Excel template.");
  }
}

export default function BulkImportMcq({ mode, title }) {
  const [file, setFile] = useState(null);
  const [batch, setBatch] = useState(null);
  const [selected, setSelected] = useState(new Set());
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
      const data = await ceephysicsUploadFields("/admin/qbank/bulk-import/parse/", "POST", { file });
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

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">{title}</h1>
      <p className="text-xs text-[var(--color-text-muted)]">{TEMPLATES[mode].helpText}</p>
      <div className="flex gap-2">
        <button onClick={() => downloadCsvTemplate(mode)} className="hm-btn-outline self-start text-xs">Download CSV template</button>
        <button onClick={() => downloadExcelTemplate(mode, setError)} className="hm-btn-outline self-start text-xs">Download Excel template</button>
      </div>

      {!batch && (
        <form onSubmit={handleParse} className="hm-card flex flex-col gap-3 p-4">
          <input type="file" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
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
                {!row.valid && <span className="rounded-full bg-brand-red-light px-2.5 py-1 text-[10px] font-bold uppercase text-brand-red">Invalid</span>}
              </div>
              {row.errors.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-xs text-brand-red">
                  {row.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
              {row.warnings?.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-xs text-amber-600">
                  {row.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
