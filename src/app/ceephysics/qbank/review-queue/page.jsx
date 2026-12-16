"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import ExplanationBuilder from "@/components/ceephysics/ExplanationBuilder";
import ExplanationPreview from "@/components/ceephysics/ExplanationPreview";
import QbankNav from "@/components/ceephysics/QbankNav";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Academic Review Queue (QB-05, 2026-12-09; review-first redesign,
// Additional Screenshot-Based Corrections, 2026-12-09): a sequential
// review workspace over exactly the same Question records -- built on
// CP-85's pagination API (one large page = the queue). Two modes, per
// the owner's own explicit complaint that the previous version
// "repeats the question statement, displays multiple approval
// controls and embeds the complete raw Explanation Builder" by
// default: "Academic Review" (default) shows only the rendered final
// content via the shared ExplanationPreview, with exactly one
// authoritative approval action; "Edit Content" drops into the full,
// unchanged Explanation Builder (still the one real editing surface,
// per the owner's own "do not create a separate question editing
// system"). The queue's own one-shot "Approve & Next" is disabled
// while in Edit Content mode -- it only ever sends
// content_review_status, not the in-progress edit buffer, so approving
// through it while mid-edit could approve an older saved revision than
// what's on screen. Use the Explanation Builder's own Approve button
// instead, which saves the edit and approves it in the same request.
// Queue filters + current position + mode both live in the URL, so
// they survive opening the full Unified Editor and coming back.

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft queue" },
  { value: "ai_verified", label: "AI-verified queue" },
];
const DIFFICULTY_OPTIONS = [
  { value: "", label: "Any difficulty" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

function buildQuery(params) {
  const usp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== "" && v != null) usp.set(k, v); });
  return usp;
}

function ReviewQueueContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const reviewStatus = searchParams.get("review_status") || "draft";
  const chapter = searchParams.get("chapter") || "";
  const difficulty = searchParams.get("difficulty") || "";
  const hasExplanation = searchParams.get("has_explanation") || "";
  const importBatch = searchParams.get("import_batch") || "";
  const index = Number(searchParams.get("index") || "0");
  const mode = searchParams.get("mode") === "edit" ? "edit" : "review";

  const [chapters, setChapters] = useState([]);
  const [queue, setQueue] = useState(null); // array of {id, text, ...} summaries
  const [current, setCurrent] = useState(null); // full detail of the question at `index`
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [showCorrectionBox, setShowCorrectionBox] = useState(false);

  useEffect(() => {
    ceephysicsApi.get("/admin/qbank/chapters/").then(setChapters).catch(() => undefined);
  }, []);

  function setQuery(patch) {
    const next = buildQuery({
      review_status: reviewStatus, chapter, difficulty, has_explanation: hasExplanation,
      import_batch: importBatch, index: 0, mode: "review", ...patch,
    });
    router.push(`/ceephysics/qbank/review-queue?${next.toString()}`);
  }

  function setMode(nextMode) {
    setQuery({ mode: nextMode, index });
  }

  function loadQueue() {
    setError("");
    const qs = buildQuery({
      review_status: reviewStatus, chapter, difficulty, has_explanation: hasExplanation,
      import_batch: importBatch, page: 1, page_size: 500,
    });
    ceephysicsApi
      .get(`/admin/qbank/questions/?${qs.toString()}`)
      .then((data) => setQueue(data.results))
      .catch((err) => setError(err.message || "Couldn't load the review queue."));
  }

  useEffect(loadQueue, [reviewStatus, chapter, difficulty, hasExplanation, importBatch]);

  useEffect(() => {
    if (!queue || queue.length === 0) return; // nothing to show -- the empty-queue message below never reads `current`
    const safeIndex = Math.min(index, queue.length - 1);
    const id = queue[safeIndex].id;
    ceephysicsApi.get(`/admin/qbank/questions/${id}/`).then(setCurrent).catch(() => undefined);
  }, [queue, index]);

  function goToIndex(nextIndex) {
    setShowCorrectionBox(false);
    setActionError("");
    setQuery({ index: nextIndex });
  }

  async function approveAndNext() {
    setActionError("");
    try {
      await ceephysicsApi.patch(`/admin/qbank/questions/${current.id}/`, {
        content_review_status: "faculty_approved", faculty_approval_confirmed: true,
      });
      loadQueue();
      goToIndex(index + 1);
    } catch (err) {
      setActionError(err.message || "Couldn't approve this question -- faculty approval needs a superuser account.");
    }
  }

  async function submitCorrectionAndNext() {
    setActionError("");
    try {
      await ceephysicsApi.patch(`/admin/qbank/questions/${current.id}/`, {
        content_review_status: "draft", review_note: noteDraft,
      });
      setNoteDraft("");
      setShowCorrectionBox(false);
      loadQueue();
      goToIndex(index + 1);
    } catch (err) {
      setActionError(err.message || "Couldn't record this correction note.");
    }
  }

  const total = queue?.length ?? 0;
  const safeIndex = Math.min(index, Math.max(0, total - 1));

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <QbankNav />
      <h1 className="text-lg font-bold text-[var(--color-text)]">Academic Review Queue</h1>

      <div className="hm-card flex flex-wrap gap-2 p-3">
        <select value={reviewStatus} onChange={(e) => setQuery({ review_status: e.target.value })} className="hm-input w-auto text-xs">
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={chapter} onChange={(e) => setQuery({ chapter: e.target.value })} className="hm-input w-auto text-xs">
          <option value="">Any chapter</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.subject_name} / {c.name}</option>)}
        </select>
        <select value={difficulty} onChange={(e) => setQuery({ difficulty: e.target.value })} className="hm-input w-auto text-xs">
          {DIFFICULTY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={hasExplanation} onChange={(e) => setQuery({ has_explanation: e.target.value })} className="hm-input w-auto text-xs">
          <option value="">Any explanation availability</option>
          <option value="true">Has explanation</option>
          <option value="false">No explanation yet</option>
        </select>
        {importBatch && (
          <span className="flex items-center gap-1 rounded-full bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase text-brand-blue">
            Batch #{importBatch}
            <button type="button" onClick={() => setQuery({ import_batch: "" })} className="ml-1">✕</button>
          </span>
        )}
      </div>

      {error && <p className="text-xs text-brand-red">{error}</p>}

      {queue && total === 0 && (
        <p className="hm-card p-4 text-sm text-[var(--color-text-muted)]">
          Nothing to review -- no questions match this queue&apos;s current filters.
        </p>
      )}

      {queue && total > 0 && current && (
        <>
          <div className="hm-card flex items-center justify-between p-3 text-xs">
            <span className="font-semibold text-[var(--color-text)]">
              Question {safeIndex + 1} of {total}
            </span>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-32 overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                <div className="h-full bg-brand-blue" style={{ width: `${((safeIndex + 1) / total) * 100}%` }} />
              </div>
              <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-1 text-[10px] font-bold uppercase text-[var(--color-text-muted)]">
                {mode === "edit" ? "Edit Content" : "Academic Review"}
              </span>
            </div>
          </div>

          {/* Question statement/options render exactly once, here --
              review-first redesign (2026-12-09): the owner's own
              explicit complaint was that this used to repeat (once here,
              again at the top of the embedded Explanation Builder). */}
          <div className="hm-card flex flex-col gap-2 p-4">
            <MixedMathText html={current.text} className="text-sm font-medium text-[var(--color-text)]" />
            <div className="flex flex-col gap-1">
              {current.options.map((o) => (
                <p key={o.id} className={`flex items-start gap-1 text-xs ${o.is_correct ? "font-semibold text-brand-green" : "text-[var(--color-text-muted)]"}`}>
                  <span>{o.is_correct ? "✓" : "—"}</span>
                  <MixedMathText html={o.text} />
                </p>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setMode(mode === "edit" ? "review" : "edit")} className="self-start text-xs font-semibold text-brand-blue">
                {mode === "edit" ? "← Back to Academic Review" : "Edit Content →"}
              </button>
              <Link href={`/ceephysics/qbank/questions/${current.id}`} className="self-start text-xs font-semibold text-brand-blue">
                Open in full Unified Editor →
              </Link>
            </div>
          </div>

          {mode === "review" ? (
            <ExplanationPreview blocks={current.explanation_blocks} title="Rendered final content (what the student would see)" />
          ) : (
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
                Edit content &amp; explanation
              </p>
              <ExplanationBuilder questionId={String(current.id)} />
              <p className="mt-2 text-[10px] text-[var(--color-text-muted)]">
                Use the Explanation Builder&apos;s own Save/Approve controls above -- they save this edit and (if you
                approve) apply approval to this exact saved revision, not an older one.
              </p>
            </div>
          )}

          {/* Sticky action bar (2026-12-09): stays visible without
              scrolling back up, and is the one authoritative place to
              advance the queue. Approve & Next is disabled in Edit
              Content mode -- it only ever sends content_review_status,
              never the in-progress edit buffer, so it must not be used
              to approve mid-edit (see file header). */}
          <div className="sticky bottom-0 z-10 hm-card flex flex-wrap items-center gap-3 border-t-2 border-brand-blue bg-[var(--color-surface)] p-3 shadow-lg">
            <button disabled={safeIndex <= 0} onClick={() => goToIndex(safeIndex - 1)} className="hm-btn-outline text-xs disabled:opacity-40">Previous</button>
            <button disabled={safeIndex >= total - 1} onClick={() => goToIndex(safeIndex + 1)} className="hm-btn-outline text-xs disabled:opacity-40">Skip</button>
            <button onClick={() => setShowCorrectionBox((v) => !v)} className="hm-btn-outline text-xs">Needs correction</button>
            <button onClick={approveAndNext} disabled={mode === "edit"} title={mode === "edit" ? "Use the Explanation Builder's own Approve button while editing" : ""} className="hm-btn-primary text-xs disabled:opacity-40">
              Approve &amp; Next
            </button>
            {actionError && <span className="text-xs text-brand-red">{actionError}</span>}
          </div>
          {showCorrectionBox && (
            <div className="hm-card flex flex-col gap-2 p-3">
              <label className="text-xs font-semibold text-[var(--color-text-muted)]">
                Correction note (recorded in this question&apos;s revision history)
              </label>
              <textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} rows={2} className="hm-input text-xs" />
              <button onClick={submitCorrectionAndNext} disabled={!noteDraft.trim()} className="hm-btn-primary self-start text-xs">
                Record correction &amp; Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AcademicReviewQueuePage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <ReviewQueueContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
