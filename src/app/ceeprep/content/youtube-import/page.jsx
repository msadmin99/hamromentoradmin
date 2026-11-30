"use client";

import Link from "next/link";
import { useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi, ceeprepUploadFields } from "@/lib/ceeprepApi";

// Grade-XII module (G12-05, 2026-11-30): bulk-link YouTube videos onto
// already-created lectures, mirroring QBank's own bulk-upload page
// (parse -> preview -> confirm) exactly. Lectures themselves are still
// created the normal way (Content -> course -> subject -> unit ->
// chapter -> "New lecture title") -- this only attaches each one's
// video, matched by slug.
const TEMPLATE_HEADER = "lecture_slug,youtube_url";

function downloadTemplate() {
  const blob = new Blob([`${TEMPLATE_HEADER}\n`], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "youtube-link-import-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function YoutubeImportContent() {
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
      const data = await ceeprepUploadFields("/admin/lectures/youtube-import/parse/", "POST", { file });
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
      const result = await ceeprepApi.post(`/admin/lectures/youtube-import/${batch.id}/confirm/`, {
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
      <Link href="/ceeprep/content" className="text-xs font-semibold text-[var(--color-text-muted)]">← Content</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Bulk YouTube Link Import</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        Lectures must already exist (create them under Content first, with a title and chapter) --
        this only attaches each one&apos;s YouTube video, matched by its slug. Each link is checked once
        against YouTube&apos;s own oEmbed service (no API key) to confirm it&apos;s real and embeddable.
      </p>
      <button onClick={downloadTemplate} className="hm-btn-outline self-start text-xs">Download CSV template</button>

      {!batch && (
        <form onSubmit={handleParse} className="hm-card flex flex-col gap-3 p-4">
          <input type="file" accept=".csv" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs" />
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button type="submit" disabled={!file || busy} className="hm-btn-primary self-start text-xs">
            {busy ? "Parsing..." : "Upload & Preview"}
          </button>
        </form>
      )}

      {summary && (
        <div className="hm-card p-4 text-sm text-[var(--color-text)]">
          Linked {summary.updated} lecture(s).{" "}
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
                {busy ? "Importing..." : `Link ${selected.size} selected`}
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
                    <p className="text-sm text-[var(--color-text)]">{row.raw.lecture_slug} — {row.raw.youtube_url}</p>
                  </div>
                </label>
                {!row.valid && <span className="rounded-full bg-brand-red-light px-2.5 py-1 text-[10px] font-bold uppercase text-brand-red">Invalid</span>}
              </div>
              {row.errors.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-xs text-brand-red">
                  {row.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePrepYoutubeImportPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <YoutubeImportContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
