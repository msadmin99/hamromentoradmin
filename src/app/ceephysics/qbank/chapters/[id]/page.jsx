"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import QuestionBulkAssociationBar from "@/components/ceephysics/QuestionBulkAssociationBar";
import QuestionListItem from "@/components/ceephysics/QuestionListItem";
import { ceephysicsApi } from "@/lib/ceephysicsApi";


function ChapterQuestionsContent() {
  const { id } = useParams();
  const [chapter, setChapter] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());

  function load() {
    setLoading(true);
    ceephysicsApi.get(`/admin/qbank/questions/?chapter=${id}`).then(setQuestions).finally(() => setLoading(false));
  }

  useEffect(load, [id]);
  useEffect(() => {
    ceephysicsApi.get(`/admin/qbank/chapters/${id}/`).then(setChapter).catch(() => undefined);
  }, [id]);

  function toggleSelect(questionId) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  function selectAll() {
    if (questions.length > 20 && !confirm(`Select all ${questions.length} questions in this chapter?`)) return;
    setSelectedIds(new Set(questions.map((q) => q.id)));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  const allSelected = useMemo(
    () => questions.length > 0 && questions.every((q) => selectedIds.has(q.id)),
    [questions, selectedIds],
  );

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs text-[var(--color-text-muted)]">
            <Link href="/ceephysics/qbank/overview" className="hover:text-brand-blue">QBank</Link>
            {chapter && <> / {chapter.subject_name}</>}
          </p>
          <h1 className="text-lg font-bold text-[var(--color-text)]">{chapter ? chapter.name : "Questions"}</h1>
        </div>
        {/* Compact toolbar (Additional Screenshot-Based Corrections,
            2026-12-09) -- replaces the old permanently-displayed inline
            "New Question" form. Creation now opens the Unified Editor's
            own creation page with this chapter pre-filled, so there is
            exactly one place questions get authored, not two. */}
        <div className="flex flex-none items-center gap-2">
          <Link href={`/ceephysics/qbank/questions/new?chapter=${id}`} className="hm-btn-primary text-xs">
            + Create question
          </Link>
          <Link
            href={`/ceephysics/bulk-import?destination=qbank&container_id=${id}&label=${encodeURIComponent(chapter?.name || "")}`}
            className="hm-btn-outline text-xs"
          >
            Bulk import
          </Link>
        </div>
      </div>
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : questions.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No questions yet.</p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
              <input type="checkbox" checked={allSelected} onChange={allSelected ? clearSelection : selectAll} />
              Select all {questions.length} question(s) in this chapter
            </label>
          </div>
          {selectedIds.size > 0 && (
            <QuestionBulkAssociationBar selectedIds={selectedIds} onClearSelection={clearSelection} onDone={load} />
          )}
          <div className="flex flex-col gap-3">
            {questions.map((q) => (
              <QuestionListItem
                key={q.id} question={q} selected={selectedIds.has(q.id)} onToggleSelect={toggleSelect}
                onChanged={load} showOptions showChapter={false}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function CeePhysicsChapterQuestionsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <ChapterQuestionsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
