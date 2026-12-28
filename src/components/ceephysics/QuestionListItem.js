"use client";

import Link from "next/link";
import { useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import QuestionLecturesDialog from "@/components/ceephysics/QuestionLecturesDialog";
import QuestionQadSetsDialog from "@/components/ceephysics/QuestionQadSetsDialog";
import DeleteQuestionDialog from "@/components/ceephysics/DeleteQuestionDialog";
import MixedMathText from "@/components/ceephysics/MixedMathText";

// Single shared question-row renderer (Additional Screenshot-Based
// Corrections, Section on "one reusable QuestionList-style component",
// 2026-12-09) -- used by the Question Library, the chapter page, and
// the Review Queue/Unmapped views, so a status badge or action never
// drifts out of sync between them again. Replaces each page's own
// locally-duplicated row markup.
//
// Deliberately keeps per-row actions to one primary ("Open editor")
// plus a single contextual "More" menu for everything else -- the
// owner's own explicit complaint about per-card button clutter
// (6+ buttons visible at once in the old chapter-page row). Deletion
// lives at the bottom of that menu, never a prominent top-level
// button.
//
// QB-DUP Phase 2 (2026-12-28): Delete now opens DeleteQuestionDialog
// rather than a bare confirm(). Deleting is a soft delete -- the
// question goes to the Trash, stays restorable, and keeps its student
// attempt history; only an unattempted question can be removed outright,
// and the server enforces that (qbank/question_lifecycle.py).

function ReviewStatusBadge({ status }) {
  const label = status === "faculty_approved" ? "Faculty-approved" : status === "ai_verified" ? "AI-verified" : "Content: draft";
  return (
    <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-text-muted)]">
      {label}
    </span>
  );
}

export default function QuestionListItem({
  question, selected, onToggleSelect, onChanged, showOptions = false, showChapter = true,
}) {
  const [lecturesOpen, setLecturesOpen] = useState(false);
  const [qadSetsOpen, setQadSetsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(fn) {
    setMenuOpen(false);
    setBusy(true);
    try {
      await fn();
      onChanged?.();
    } catch (err) {
      alert(err.message || "That action couldn't be completed.");
    } finally {
      setBusy(false);
    }
  }

  const toggleActive = () => run(() => ceephysicsApi.patch(`/admin/qbank/questions/${question.id}/`, { is_active: !question.is_active }));
  const toggleFreePreview = () => run(() => ceephysicsApi.patch(`/admin/qbank/questions/${question.id}/`, { is_free_preview: !question.is_free_preview }));
  const remove = () => { setMenuOpen(false); setDeleteOpen(true); };

  return (
    <div className="hm-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {onToggleSelect && (
            <input
              type="checkbox" checked={!!selected} onChange={() => onToggleSelect(question.id)}
              className="mt-1 flex-none" aria-label="Select this question"
            />
          )}
          <div className="min-w-0">
            <p className="text-xs text-[var(--color-text-muted)]">
              #{question.id}
              {showChapter && question.subject_name && ` · ${question.subject_name} / ${question.chapter_name}`}
              {/* PYQ/QBank bulk-import parity (2026-12-26): a question
                  imported via the PYQ bulk importer has no chapter/
                  subject at all (it belongs to an exam_year instead) --
                  AdminQuestionSerializer already returns exam_board_name/
                  exam_year_value for these rows; this just displays them,
                  so "View imported questions" after a PYQ import (this
                  same shared row renderer, reached from the Library) no
                  longer silently drops the question's academic context. */}
              {showChapter && !question.subject_name && question.exam_board_name && ` · ${question.exam_board_name} ${question.exam_year_value ?? ""}`}
              {question.difficulty && ` · ${question.difficulty}`}
            </p>
            <MixedMathText html={question.text} className="text-sm text-[var(--color-text)]" />
            {showOptions && (
              <div className="mt-1 flex flex-col gap-0.5">
                {question.options.map((o) => (
                  <p key={o.id} className={`flex items-start gap-1 text-xs ${o.is_correct ? "font-semibold text-brand-green" : "text-[var(--color-text-muted)]"}`}>
                    <span>{o.is_correct ? "✓" : "—"}</span>
                    <MixedMathText html={o.text} />
                  </p>
                ))}
              </div>
            )}
            <p className="mt-1 flex flex-wrap gap-1">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${question.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
                {question.is_active ? "Published" : "Unpublished"}
              </span>
              <ReviewStatusBadge status={question.content_review_status} />
              {question.is_free_preview && (
                <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-blue">Free sample</span>
              )}
              {question.lecture_count > 0 && (
                <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold text-brand-blue">Lectures: {question.lecture_count}</span>
              )}
              {question.qad_set_count > 0 && (
                <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold text-brand-blue">QAD sets: {question.qad_set_count}</span>
              )}
            </p>
          </div>
        </div>
        <div className="relative flex flex-none items-center gap-1.5">
          <Link href={`/ceephysics/qbank/questions/${question.id}`} className="hm-btn-primary text-xs">Open editor</Link>
          <button type="button" disabled={busy} onClick={() => setMenuOpen((v) => !v)} className="hm-btn-outline px-2 text-xs" aria-label="More actions">
            ⋯
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full z-10 mt-1 w-56 flex-col gap-0.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 text-xs shadow-lg flex">
              <button type="button" onClick={() => { setMenuOpen(false); setLecturesOpen(true); }} className="rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-muted)]">
                {question.lecture_count > 0 ? `Lectures (${question.lecture_count})` : "Attach to lecture"}
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); setQadSetsOpen(true); }} className="rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-muted)]">
                {question.qad_set_count > 0 ? `QAD sets (${question.qad_set_count})` : "Attach to QAD set"}
              </button>
              <button type="button" onClick={toggleFreePreview} className="rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-muted)]">
                {question.is_free_preview ? "Unmark free sample" : "Mark as free sample"}
              </button>
              <button type="button" onClick={toggleActive} className="rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-muted)]">
                {question.is_active ? "Unpublish" : "Publish"}
              </button>
              <div className="my-0.5 border-t border-[var(--color-border)]" />
              <button type="button" onClick={remove} className="rounded px-2 py-1.5 text-left font-semibold text-brand-red hover:bg-brand-red/10">
                Delete...
              </button>
            </div>
          )}
        </div>
      </div>
      {lecturesOpen && (
        <QuestionLecturesDialog question={question} onClose={() => { setLecturesOpen(false); onChanged?.(); }} />
      )}
      {qadSetsOpen && (
        <QuestionQadSetsDialog question={question} onClose={() => { setQadSetsOpen(false); onChanged?.(); }} />
      )}
      {deleteOpen && (
        <DeleteQuestionDialog
          question={question}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => onChanged?.()}
        />
      )}
    </div>
  );
}
