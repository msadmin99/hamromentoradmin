"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const DESTINATION_LABELS = { qbank: "QBank", pyq: "Physics PYQ", lecture: "Lecture", qad: "QAD set" };

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : null;
}

// QBank Management Studio / Import History (2026-12-09): a read-only
// browse of past bulk-import batches across every destination --
// previously there was no way to look back at what was imported and
// when without querying the database directly.
//
// Import History improvements (item 13, 2026-12-09): added "Imported
// on" (created_at) -- this field already existed on the serializer but
// was never actually rendered. Every fallback below is the literal
// text "Not recorded" rather than a fabricated value, and only where
// the underlying field is genuinely absent (e.g. an older batch
// created before source_filename/created_by were tracked) -- the
// batch's own id is always real and kept as a stable reference even
// when its filename isn't known.
export default function QbankImportHistoryPanel() {
  const [batches, setBatches] = useState(null);
  const [error, setError] = useState("");
  const [destinationFilter, setDestinationFilter] = useState("");

  function load() {
    const qs = destinationFilter ? `?destination=${destinationFilter}` : "";
    ceephysicsApi.get(`/admin/qbank/import-batches/${qs}`).then(setBatches).catch((err) => setError(err.message || "Couldn't load import history."));
  }

  useEffect(load, [destinationFilter]);

  return (
    <div className="flex flex-col gap-3">
      {error && <p className="text-sm text-brand-red">{error}</p>}
      <div className="flex items-center gap-2">
        <label className="text-xs font-semibold text-[var(--color-text-muted)]">Destination</label>
        <select value={destinationFilter} onChange={(e) => setDestinationFilter(e.target.value)} className="hm-input w-auto text-xs">
          <option value="">All</option>
          {Object.entries(DESTINATION_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>
      {batches === null ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : batches.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No import batches yet.</p>
      ) : (
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="text-left text-[var(--color-text-muted)]">
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">File</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Destination</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Format</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Valid / Invalid</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Imported by</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Imported on</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Confirmed on</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Status</th>
              <th className="border-b border-[var(--color-border)] py-1.5 pr-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b.id}>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2 text-[var(--color-text)]">
                  Batch #{b.id}
                  {!b.source_filename && <span className="ml-1 italic text-[var(--color-text-muted)]">(filename not recorded)</span>}
                  {b.source_filename && <span className="ml-1 text-[var(--color-text-muted)]">({b.source_filename})</span>}
                </td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2">{DESTINATION_LABELS[b.destination] || b.destination}</td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2 uppercase">{b.source_format}</td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2">{b.valid_count} / {b.invalid_count}</td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2">{b.created_by_username || "Not recorded"}</td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2 whitespace-nowrap">{formatDate(b.created_at) || "Not recorded"}</td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2 whitespace-nowrap">{formatDate(b.consumed_at) || "Not yet confirmed"}</td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2">
                  {b.consumed_at ? (
                    <span className="font-semibold text-brand-green">Imported</span>
                  ) : (
                    <span className="text-[var(--color-text-muted)]">Not confirmed</span>
                  )}
                </td>
                <td className="border-b border-[var(--color-border)] py-1.5 pr-2">
                  {b.consumed_at && (
                    <div className="flex gap-2">
                      <Link href={`/ceephysics/qbank/library?import_batch=${b.id}`} className="font-semibold text-brand-blue">
                        View questions
                      </Link>
                      <Link href={`/ceephysics/qbank/review-queue?import_batch=${b.id}`} className="font-semibold text-brand-blue">
                        Review
                      </Link>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
