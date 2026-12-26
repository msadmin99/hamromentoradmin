"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function QuestionForm({ examYearId, onCreated }) {
  const [text, setText] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function setOption(i, value) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? value : o)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/qbank/questions/", {
        exam_year: examYearId, text, explanation,
        options: options.map((text, i) => ({ text, is_correct: i === correctIndex })),
      });
      setText(""); setOptions(["", "", "", ""]); setCorrectIndex(0); setExplanation("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the question.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New question</p>
      <textarea required value={text} onChange={(e) => setText(e.target.value)} placeholder="Question text" rows={2} className="hm-input" />
      {options.map((opt, i) => (
        <div key={i} className="flex items-center gap-2">
          <input type="radio" name="correct" checked={correctIndex === i} onChange={() => setCorrectIndex(i)} />
          <input required value={opt} onChange={(e) => setOption(i, e.target.value)} placeholder={`Option ${i + 1}`} className="hm-input flex-1" />
        </div>
      ))}
      <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Explanation (optional)" rows={2} className="hm-input" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Creating..." : "Create question (unpublished)"}
      </button>
    </form>
  );
}

function QuestionRow({ question, selected, onToggleSelect, onChanged }) {
  async function toggleActive() {
    await ceephysicsApi.patch(`/admin/qbank/questions/${question.id}/`, { is_active: !question.is_active });
    onChanged();
  }

  async function remove() {
    if (!confirm("Delete this question?")) return;
    await ceephysicsApi.del(`/admin/qbank/questions/${question.id}/`);
    onChanged();
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-start justify-between gap-3">
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={selected} onChange={() => onToggleSelect(question.id)} />
          <MixedMathText html={question.text} className="text-sm font-medium text-[var(--color-text)]" />
        </label>
        <div className="flex flex-none items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${question.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
            {question.is_active ? "Published" : "Draft"}
          </span>
          <button onClick={toggleActive} className="hm-btn-outline text-xs">{question.is_active ? "Unpublish" : "Publish"}</button>
          <button onClick={remove} className="text-xs font-semibold text-brand-red">Delete</button>
        </div>
      </div>
      <div className="mt-2 flex flex-col gap-1">
        {question.options.map((o) => (
          <p key={o.id} className={`flex items-start gap-1 text-xs ${o.is_correct ? "font-semibold text-brand-green" : "text-[var(--color-text-muted)]"}`}>
            <span>{o.is_correct ? "✓" : "—"}</span>
            <MixedMathText html={o.text} />
          </p>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-text-muted)]">
          {question.content_review_status === "faculty_approved" ? "Faculty-approved"
            : question.content_review_status === "ai_verified" ? "AI-verified" : "Content: draft"}
        </span>
        <Link href={`/ceephysics/explanation/${question.id}`} className="hm-btn-outline text-xs">
          Explanation Builder
        </Link>
      </div>
    </div>
  );
}

function ExamYearQuestionsContent() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const importBatch = searchParams.get("import_batch") || "";
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [examYear, setExamYear] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState(null);
  const [publishError, setPublishError] = useState("");

  function load() {
    setLoading(true);
    const qs = new URLSearchParams({ exam_year: id });
    if (importBatch) qs.set("import_batch", importBatch);
    ceephysicsApi.get(`/admin/qbank/questions/?${qs.toString()}`).then(setQuestions).finally(() => setLoading(false));
  }

  useEffect(load, [id, importBatch]);
  useEffect(() => {
    ceephysicsApi.get(`/admin/pyq/years/${id}/`).then(setExamYear).catch(() => undefined);
  }, [id]);

  function toggleSelect(questionId) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  const allSelected = questions.length > 0 && questions.every((q) => selectedIds.has(q.id));

  async function applyBulkPublish() {
    setPublishing(true);
    setPublishError("");
    try {
      const data = await ceephysicsApi.post("/admin/qbank/questions/bulk-publish/", {
        question_ids: Array.from(selectedIds),
      });
      setPublishResult({ published: data.published, already_active: data.already_active });
      setPublishOpen(false);
      setSelectedIds(new Set());
      load();
    } catch (err) {
      setPublishError(err.message || "Couldn't publish the selected questions.");
    } finally {
      setPublishing(false);
    }
  }

  const label = examYear ? `${examYear.exam_board_name} ${examYear.year}` : "Exam year";

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <Link href="/ceephysics/pyq" className="text-xs font-semibold text-brand-blue">← All exam boards</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-[var(--color-text)]">{label} — Questions</h1>
          <Link
            href={`/ceephysics/pyq/bulk-import?container_id=${id}&label=${encodeURIComponent(label)}`}
            className="hm-btn-outline text-xs"
          >
            Bulk upload questions for this year
          </Link>
        </div>
      </div>

      {/* Review-uploaded-MCQs scoping: a bulk import lands here with
          ?import_batch=<id> (BulkImportMcq's "View imported questions"
          link) so faculty can review just the freshly uploaded rows
          instead of this exam year's entire question history. */}
      {importBatch && (
        <div className="hm-card flex flex-wrap items-center justify-between gap-2 p-3">
          <span className="text-xs text-[var(--color-text-muted)]">
            Showing only the {questions.length} question(s) from import batch #{importBatch}.
          </span>
          <Link href={`/ceephysics/pyq/years/${id}`} className="text-xs font-semibold text-brand-blue">
            View all questions for this year
          </Link>
        </div>
      )}

      <QuestionForm examYearId={id} onCreated={load} />

      {questions.length > 0 && (
        <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
          <input
            type="checkbox" checked={allSelected}
            onChange={() => setSelectedIds(allSelected ? new Set() : new Set(questions.map((q) => q.id)))}
          />
          Select all {questions.length} question(s)
        </label>
      )}

      {selectedIds.size > 0 && (
        <div className="hm-card flex flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-[var(--color-text)]">{selectedIds.size} question(s) selected</span>
            <button onClick={() => setSelectedIds(new Set())} className="hm-btn-outline text-xs">Clear selection</button>
            <button onClick={() => setPublishOpen((v) => !v)} className="hm-btn-outline text-xs text-brand-red">
              Publish selected (skip faculty review)
            </button>
            {publishError && <span className="text-xs text-brand-red">{publishError}</span>}
          </div>
          {publishOpen && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-3">
              <span className="text-xs text-[var(--color-text-muted)]">
                Publishes {selectedIds.size} question(s) immediately, live to students. Their review status is
                left as-is (AI-verified/draft) so faculty can still review and approve them later — this only
                skips the normal publish-after-approval order. Superuser-only; the same bypass used in the
                QBank Question Library.
              </span>
              <button onClick={applyBulkPublish} disabled={publishing} className="hm-btn-primary text-xs bg-brand-red border-brand-red">
                {publishing ? "Publishing..." : `Confirm: publish ${selectedIds.size} question(s) now`}
              </button>
            </div>
          )}
        </div>
      )}
      {publishResult && (
        <p className="text-xs text-brand-green">
          Published {publishResult.published} question(s)
          {publishResult.already_active > 0 ? ` (${publishResult.already_active} were already published)` : ""}.
        </p>
      )}

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : questions.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No questions yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {questions.map((q) => (
            <QuestionRow key={q.id} question={q} selected={selectedIds.has(q.id)} onToggleSelect={toggleSelect} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsPyqYearQuestionsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <ExamYearQuestionsContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
