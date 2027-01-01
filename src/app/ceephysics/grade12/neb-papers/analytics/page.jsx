"use client";

/* Admin analytics preview (G12-PASTQ, owner's Issue 4).
 *
 * The same computation the student endpoint will use, but able to
 * include drafts and unverified transcriptions so faculty can spot a
 * missing paper or a mis-tagged chapter *before* a statistic built on
 * it reaches anyone. Toggling "verified only" shows exactly what a
 * student would see today.
 *
 * Every figure here is rendered with the evidence that produced it.
 * That is not presentation politeness: the API returns the numbers and
 * their evidence in one object precisely so a screen cannot show the
 * number while dropping "based on 3 papers, 2079 is missing".
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const FIGURES = [
  { key: "printed", label: "Printed" },
  { key: "compulsory", label: "Compulsory" },
  { key: "alternative", label: "Alternative" },
  { key: "maximum_available", label: "Max available" },
];

function EvidenceBanner({ evidence, includeUnverified }) {
  return (
    <div
      className={`rounded border p-3 text-xs ${
        includeUnverified
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-emerald-300 bg-emerald-50 text-emerald-900"
      }`}
    >
      <p className="font-semibold">
        {includeUnverified ? "Admin preview — includes unverified material" : "Exactly what students would see"}
      </p>
      <p className="mt-1">{evidence.statement}</p>
      {evidence.years_missing_from_span?.length ? (
        <p className="mt-1">Gaps in the span: {evidence.years_missing_from_span.join(", ")}.</p>
      ) : null}
      {evidence.papers_incomplete?.length ? (
        <p className="mt-1">Incomplete sources: {evidence.papers_incomplete.join(", ")}.</p>
      ) : null}
    </div>
  );
}

function AnalyticsPreviewPage() {
  const [data, setData] = useState(null);
  const [includeUnverified, setIncludeUnverified] = useState(true);
  const [curriculum, setCurriculum] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const params = new URLSearchParams({ include_unverified: String(includeUnverified) });
    if (curriculum) params.set("curriculum_version", curriculum);
    ceephysicsApi
      .get(`/admin/grade12/neb/analytics-preview/?${params.toString()}`)
      .then(setData)
      .catch((err) => setError(err.message || "Couldn't load the analytics preview."));
  }, [includeUnverified, curriculum]);

  useEffect(load, [load]);

  if (error) return <p className="text-sm text-brand-red">{error}</p>;
  if (!data) return <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>;

  const years = data.evidence.years_included || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-text)]">Analytics preview</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            Check the figures before any of them are publishable.
          </p>
        </div>
        <Link href="/ceephysics/grade12/neb-papers" className="hm-btn-outline text-xs">Back to papers</Link>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={includeUnverified}
            onChange={(e) => setIncludeUnverified(e.target.checked)} />
          Include drafts and unverified transcriptions
        </label>
        <label className="text-xs">
          Curriculum version
          <input className="hm-input mt-1" value={curriculum}
            onChange={(e) => setCurriculum(e.target.value)} placeholder="all versions" />
        </label>
      </div>

      <EvidenceBanner evidence={data.evidence} includeUnverified={includeUnverified} />

      <div className="hm-card p-4">
        <p className="text-sm font-semibold text-[var(--color-text)]">What each figure means</p>
        <dl className="mt-2 space-y-1 text-xs text-[var(--color-text-muted)]">
          {FIGURES.map((figure) => (
            <div key={figure.key}>
              <dt className="inline font-medium text-[var(--color-text)]">{figure.label}: </dt>
              <dd className="inline">{data.figure_meanings[figure.key]}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="hm-card overflow-x-auto p-0">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="p-2">Chapter</th>
              {FIGURES.map((f) => <th key={f.key} className="p-2 text-right">{f.label}</th>)}
              <th className="p-2 text-right">Questions</th>
              <th className="p-2">Coverage</th>
            </tr>
          </thead>
          <tbody>
            {data.chapters.length === 0 ? (
              <tr>
                <td colSpan={FIGURES.length + 3} className="p-4 text-center text-[var(--color-text-muted)]">
                  Nothing to show yet — no questions match this window.
                </td>
              </tr>
            ) : (
              data.chapters.map((row) => (
                <tr key={row.chapter_id} className="border-t border-[var(--color-border)]">
                  <td className="p-2 font-medium text-[var(--color-text)]">{row.chapter_name}</td>
                  {FIGURES.map((f) => (
                    <td key={f.key} className="p-2 text-right tabular-nums">{row[f.key]}</td>
                  ))}
                  <td className="p-2 text-right tabular-nums">{row.question_count}</td>
                  <td className="p-2 text-[var(--color-text-muted)]">{row.coverage_statement}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="hm-card p-4">
          <p className="text-sm font-semibold text-[var(--color-text)]">Exact repetition</p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Read from the links: several appearances pointing at one learning record.
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {data.repetition.exact.length === 0 ? (
              <li className="text-[var(--color-text-muted)]">No question has been asked twice in this window yet.</li>
            ) : (
              data.repetition.exact.map((row) => (
                <li key={`${row.content_kind}-${row.content_id}`}>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">{row.content_kind}</span>{" "}
                  {row.statement}
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="hm-card p-4">
          <p className="text-sm font-semibold text-[var(--color-text)]">Faculty-confirmed groups</p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Concept, numerical-pattern and derivation repetition. Never inferred — every membership was confirmed by
            a person.
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {data.repetition.groups.length === 0 ? (
              <li className="text-[var(--color-text-muted)]">No groups have been confirmed for this window.</li>
            ) : (
              data.repetition.groups.map((row) => (
                <li key={row.group_id}>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">{row.kind}</span>{" "}
                  {row.statement}
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {years.length ? (
        <div className="hm-card overflow-x-auto p-4">
          <p className="text-sm font-semibold text-[var(--color-text)]">Question types by year</p>
          <table className="mt-2 w-full text-xs">
            <thead className="text-left">
              <tr>
                <th className="p-1">Year</th>
                <th className="p-1">MCQ</th>
                <th className="p-1">Short</th>
                <th className="p-1">Long</th>
                <th className="p-1">Numerical</th>
              </tr>
            </thead>
            <tbody>
              {years.map((year) => {
                const mix = data.question_type_mix[year] || {};
                return (
                  <tr key={year} className="border-t border-[var(--color-border)]">
                    <td className="p-1 font-medium">{year}</td>
                    <td className="p-1 tabular-nums">{mix.mcq || 0}</td>
                    <td className="p-1 tabular-nums">{mix.short || 0}</td>
                    <td className="p-1 tabular-nums">{mix.long || 0}</td>
                    <td className="p-1 tabular-nums">{mix.numerical || 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

export default function Page() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <AnalyticsPreviewPage />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
