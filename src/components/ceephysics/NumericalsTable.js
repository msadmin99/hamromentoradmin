"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import OriginBadge from "@/components/ceephysics/OriginBadge";

const PAGE_SIZE = 25;

const SORT_VALUE = {
  title: (n) => n.title?.toLowerCase() || "",
  chapter: (n) => (n.chapter_name || "").toLowerCase(),
  topic: (n) => (n.topic_name || "").toLowerCase(),
  difficulty: (n) => n.difficulty || "",
  marks: (n) => (n.marks == null ? -1 : n.marks),
  neb_year: (n) => n.neb_year || "",
  status: (n) => n.status || "",
};

function SortHeader({ field, sortKey, sortDir, onSort, children, className = "" }) {
  const active = sortKey === field;
  return (
    <th scope="col" className={`px-4 py-3 ${className}`}>
      <button type="button" onClick={() => onSort(field)} className="inline-flex items-center gap-1 font-semibold hover:text-brand-blue">
        {children}
        {active && <span className="text-[10px]">{sortDir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );
}

// 2026-12-20 (owner-reported): a chapter can hold 50-100 numericals --
// replaces the old flat card list with a real sortable table, same
// desktop-table/mobile-card-split convention as StudentsTable.js.
// Client-side sort/paginate only (no backend change): the admin always
// works within one chapter/topic filter at a time, so result sets stay
// small enough for this.
// `selection` is optional (the object returned by useBulkSelection): when
// supplied, a checkbox column is shown so rows can be published in bulk.
export default function NumericalsTable({ rows, loading, selection = null }) {
  const [sortKey, setSortKey] = useState("title");
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(0);
  // Reset to page 1 whenever the filtered row set changes -- adjusting
  // state during render (React's own recommended pattern for "reset on
  // prop change") instead of an effect, so it takes effect in the same
  // render rows changes instead of causing an extra one.
  const [rowsForPage, setRowsForPage] = useState(rows);
  if (rows !== rowsForPage) {
    setRowsForPage(rows);
    setPage(0);
  }

  const sorted = useMemo(() => {
    const getValue = SORT_VALUE[sortKey];
    return [...rows].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [rows, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const pageRows = sorted.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  function onSort(field) {
    if (sortKey === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(field);
      setSortDir("asc");
    }
  }

  if (loading) return <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>;
  if (rows.length === 0) return <p className="text-sm text-[var(--color-text-muted)]">No numerical solutions match.</p>;

  return (
    <div className="hm-card overflow-hidden">
      {/* Desktop / tablet */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="bg-[var(--color-surface-muted)] text-left text-xs font-semibold text-[var(--color-text-muted)]">
            <tr>
              {selection && <th scope="col" className="w-10 px-4 py-3" />}
              <SortHeader field="title" sortKey={sortKey} sortDir={sortDir} onSort={onSort}>Title</SortHeader>
              <SortHeader field="chapter" sortKey={sortKey} sortDir={sortDir} onSort={onSort}>Chapter</SortHeader>
              <SortHeader field="topic" sortKey={sortKey} sortDir={sortDir} onSort={onSort}>Topic</SortHeader>
              <SortHeader field="difficulty" sortKey={sortKey} sortDir={sortDir} onSort={onSort}>Difficulty</SortHeader>
              <SortHeader field="marks" sortKey={sortKey} sortDir={sortDir} onSort={onSort}>Marks</SortHeader>
              <SortHeader field="neb_year" sortKey={sortKey} sortDir={sortDir} onSort={onSort}>NEB year</SortHeader>
              <SortHeader field="status" sortKey={sortKey} sortDir={sortDir} onSort={onSort}>Status</SortHeader>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {pageRows.map((n) => (
              <tr key={n.id} className="transition-colors hover:bg-[var(--color-surface-muted)]/60">
                {selection && (
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selection.selected.has(n.id)}
                      onChange={() => selection.toggle(n.id)}
                      className="h-4 w-4"
                      aria-label={`Select ${n.title}`}
                    />
                  </td>
                )}
                <td className="px-4 py-3">
                  <Link href={`/ceephysics/grade12/numericals/${n.id}`} className="font-semibold text-[var(--color-text)] hover:text-brand-blue">
                    {n.title}
                  </Link>
                  {n.is_free_preview && (
                    <span className="ml-2 rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-blue">Free</span>
                  )}
                  {/* G12-5B: provenance was already on the admin serializer
                      but shown nowhere, so staff could not tell AI practice
                      content from source-derived content in this list. */}
                  <OriginBadge origin={n.content_origin} className="ml-2" />
                </td>
                <td className="px-4 py-3 text-[var(--color-text-muted)]">{n.chapter_name}</td>
                <td className="px-4 py-3 text-[var(--color-text-muted)]">
                  {n.topic_name ? (n.subtopic_name ? `${n.topic_name} › ${n.subtopic_name}` : n.topic_name) : "—"}
                </td>
                <td className="px-4 py-3 capitalize text-[var(--color-text-muted)]">{n.difficulty}</td>
                <td className="px-4 py-3 text-[var(--color-text-muted)]">{n.marks ?? "—"}</td>
                <td className="px-4 py-3 text-[var(--color-text-muted)]">{n.neb_year || "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                      n.status === "published" ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
                    }`}
                  >
                    {n.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <div className="divide-y divide-[var(--color-border)] md:hidden">
        {pageRows.map((n) => (
          <div key={n.id} className="flex items-center gap-2 p-4">
            {selection && (
              <input
                type="checkbox"
                checked={selection.selected.has(n.id)}
                onChange={() => selection.toggle(n.id)}
                className="h-4 w-4 shrink-0"
                aria-label={`Select ${n.title}`}
              />
            )}
            <Link href={`/ceephysics/grade12/numericals/${n.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-2 hover:bg-[var(--color-surface-muted)]">
            <div className="min-w-0">
              <p className="flex items-center gap-2 truncate text-sm font-semibold text-[var(--color-text)]">
                <span className="truncate">{n.title}</span>
                <OriginBadge origin={n.content_origin} />
              </p>
              <p className="truncate text-xs text-[var(--color-text-muted)]">
                {n.chapter_name}
                {n.topic_name ? ` › ${n.topic_name}${n.subtopic_name ? ` › ${n.subtopic_name}` : ""}` : ""}
                {" · "}{n.difficulty} {n.marks ? `· ${n.marks} marks` : ""} {n.neb_year ? `· NEB ${n.neb_year}` : ""}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                n.status === "published" ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
              }`}
            >
              {n.status}
            </span>
            </Link>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--color-border)] px-4 py-2.5 text-xs text-[var(--color-text-muted)]">
        <span>
          Page {page + 1} of {totalPages} · {rows.length} result{rows.length === 1 ? "" : "s"}
        </span>
        <div className="flex gap-1">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="hm-btn-outline px-2 py-1 text-xs disabled:opacity-40">
            Prev
          </button>
          <button type="button" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)} className="hm-btn-outline px-2 py-1 text-xs disabled:opacity-40">
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
