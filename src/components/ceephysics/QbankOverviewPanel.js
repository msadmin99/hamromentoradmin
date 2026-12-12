"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Overview reorganization (Professional QBank UI/UX Redesign,
// item 11, 2026-12-09): replaces the previous single flat grid of 11
// equally-prominent stat cards (the owner's own explicit "not 12
// equally-prominent stat cards" complaint) with real visual hierarchy
// across four categories -- Publication status is primary (larger
// cards), Academic review/Content completeness/Associations are
// secondary (compact chips) -- and every number that has an obvious
// destination is now a clickable drill-down into the Library or
// Review Queue, pre-filtered. Every value is still the same live
// query this always was -- only the layout and linking changed.

const TONE_CLASS = {
  default: "text-[var(--color-text)]",
  green: "text-brand-green",
  amber: "text-brand-amber",
  blue: "text-brand-blue",
  muted: "text-[var(--color-text-muted)]",
};

function PrimaryStat({ label, value, tone, href }) {
  const body = (
    <div className="hm-card flex flex-col gap-1 p-4">
      <span className={`text-2xl font-extrabold ${TONE_CLASS[tone || "default"]}`}>{value}</span>
      <span className="text-xs font-medium text-[var(--color-text-muted)]">{label}</span>
    </div>
  );
  return href ? <Link href={href} className="block transition hover:opacity-80">{body}</Link> : body;
}

function SecondaryStat({ label, value, tone, href }) {
  const body = (
    <div className="hm-card flex items-baseline gap-1.5 px-3 py-1.5">
      <span className={`text-sm font-bold ${TONE_CLASS[tone || "default"]}`}>{value}</span>
      <span className="text-[11px] text-[var(--color-text-muted)]">{label}</span>
    </div>
  );
  return href ? <Link href={href} className="transition hover:opacity-80">{body}</Link> : body;
}

function CategorySection({ title, children }) {
  return (
    <div>
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">{title}</h2>
      {children}
    </div>
  );
}

export default function QbankOverviewPanel({ onViewHistory }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    ceephysicsApi.get("/admin/qbank/overview/").then(setData).catch((err) => setError(err.message || "Couldn't load the QBank overview."));
  }, []);

  if (error) return <p className="text-sm text-brand-red">{error}</p>;
  if (!data) return <p className="text-sm text-[var(--color-text-muted)]">Loading overview...</p>;

  const unpublished = data.total_questions - data.published_questions;

  return (
    <div className="flex flex-col gap-5">
      <CategorySection title="Publication status">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <PrimaryStat label="Total QBank questions" value={data.total_questions} href="/ceephysics/qbank/library" />
          <PrimaryStat label="Published" value={data.published_questions} tone="green" href="/ceephysics/qbank/library?is_active=true" />
          <PrimaryStat label="Unpublished" value={unpublished} tone="muted" href="/ceephysics/qbank/library?is_active=false" />
          <PrimaryStat
            label="Published, not faculty-approved"
            value={data.published_not_approved_questions}
            tone={data.published_not_approved_questions > 0 ? "amber" : "green"}
            href="/ceephysics/qbank/library?is_active=true&review_status=draft"
          />
        </div>
      </CategorySection>

      <CategorySection title="Academic review">
        <div className="flex flex-wrap gap-2">
          <SecondaryStat label="Draft" value={data.draft_questions} href="/ceephysics/qbank/review-queue?review_status=draft" />
          <SecondaryStat label="AI-verified" value={data.ai_verified_questions} tone="amber" href="/ceephysics/qbank/review-queue?review_status=ai_verified" />
          <SecondaryStat label="Faculty-approved" value={data.faculty_approved_questions} tone="green" href="/ceephysics/qbank/library?review_status=faculty_approved" />
        </div>
      </CategorySection>

      <CategorySection title="Content completeness">
        <div className="flex flex-wrap gap-2">
          <SecondaryStat label="With explanation" value={data.questions_with_explanation} href="/ceephysics/qbank/library?has_explanation=true" />
          <SecondaryStat label="Without explanation" value={data.questions_without_explanation} tone="amber" href="/ceephysics/qbank/library?has_explanation=false" />
          <SecondaryStat label="With diagram" value={data.questions_with_diagram} href="/ceephysics/qbank/library?has_diagram=true" />
          <SecondaryStat label="With graph" value={data.questions_with_graph} href="/ceephysics/qbank/library?has_graph=true" />
          <SecondaryStat label="With interactive component" value={data.questions_with_interactive_component} href="/ceephysics/qbank/library?has_interactive=true" />
        </div>
      </CategorySection>

      <CategorySection title="Associations">
        <div className="flex flex-wrap gap-2">
          <SecondaryStat label="Lecture-associated" value={data.questions_lecture_associated} tone="blue" href="/ceephysics/qbank/library?has_lecture=true" />
          <SecondaryStat label="QAD-associated" value={data.questions_qad_associated} tone="blue" href="/ceephysics/qbank/library?has_qad=true" />
        </div>
      </CategorySection>

      <CategorySection title="Recent import batches">
        <div className="mb-2 flex justify-end">
          <button onClick={onViewHistory} className="text-xs font-semibold text-brand-blue">View all →</button>
        </div>
        {data.recent_import_batches.length === 0 ? (
          <p className="text-xs italic text-[var(--color-text-muted)]">No imports yet.</p>
        ) : (
          <div className="flex flex-col gap-1">
            {data.recent_import_batches.map((b) => (
              <div key={b.id} className="hm-card flex items-center justify-between px-3 py-2 text-xs">
                <span className="text-[var(--color-text)]">
                  {b.source_filename || `Batch #${b.id}`} — {b.destination} ({b.source_format})
                </span>
                <span className="text-[var(--color-text-muted)]">
                  {b.valid_count} valid / {b.invalid_count} invalid{b.consumed_at ? " · imported" : " · not confirmed"}
                </span>
              </div>
            ))}
          </div>
        )}
      </CategorySection>
    </div>
  );
}
