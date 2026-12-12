"use client";

import { useEffect, useState } from "react";
import AcademicTree, { AddChildForm, NodeHeader, useJumpHighlight } from "@/components/ceephysics/AcademicTree";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Curriculum Management (redesigned 2026-12-07, refactored 2026-12-08 --
// AAM-03 -- onto the shared AcademicTree shell). This file now owns only
// what's specific to raw curriculum editing: Topic/Subtopic rendering
// inside an expanded Chapter. Subject/Unit/Chapter chrome (rename,
// reorder, visibility, delete, metadata, resource drawer, search/jump,
// grade filter) lives in AcademicTree.js and is shared with Lecture
// Management/QAD/Grade-XII.

function SubtopicRow({ subtopic, siblings, onRefresh, jumpTarget, gradeFilter }) {
  const { ref, flash } = useJumpHighlight(jumpTarget, "subtopic", subtopic.id);
  if (gradeFilter !== "all" && subtopic.grade_classification && subtopic.grade_classification !== gradeFilter) return null;

  return (
    <div
      ref={ref}
      className={`flex items-center gap-2 rounded-md px-2 py-1 transition-shadow hover:bg-[var(--color-surface-muted)] ${
        flash ? "ring-2 ring-brand-blue" : ""
      }`}
    >
      <span className="w-4 flex-none" />
      <NodeHeader kind="subtopic" node={subtopic} siblings={siblings} onRefresh={onRefresh} />
    </div>
  );
}

function TopicBlock({ topic, siblings, onRefresh, jumpTarget, gradeFilter }) {
  const [expanded, setExpanded] = useState(false);
  const subtopics = topic.subtopics || [];
  const { ref, flash, isTarget } = useJumpHighlight(jumpTarget, "topic", topic.id);
  const shouldForceExpand = !!jumpTarget && (isTarget || jumpTarget.topicId === topic.id);

  useEffect(() => {
    if (shouldForceExpand) setExpanded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget]);

  if (gradeFilter !== "all" && topic.grade_classification && topic.grade_classification !== gradeFilter) return null;

  return (
    <div ref={ref} className={`overflow-hidden rounded-lg border border-[var(--color-border)] bg-white transition-shadow ${flash ? "ring-2 ring-brand-blue" : ""}`}>
      <div className="flex items-center gap-2 px-3 py-1.5">
        <button type="button" onClick={() => setExpanded((v) => !v)} className="w-4 flex-none text-center text-[10px] text-[var(--color-text-muted)]">
          {expanded ? "▾" : "▸"}
        </button>
        <NodeHeader kind="topic" node={topic} siblings={siblings} onRefresh={onRefresh} />
      </div>
      {expanded && (
        <div className="flex flex-col gap-1 p-2 pl-6">
          {subtopics.length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">No subtopics yet.</p>}
          {subtopics.map((subtopic) => (
            <SubtopicRow key={subtopic.id} subtopic={subtopic} siblings={subtopics} onRefresh={onRefresh} jumpTarget={jumpTarget} gradeFilter={gradeFilter} />
          ))}
          <AddChildForm parentKind="topic" parentId={topic.id} siblingCount={subtopics.length} onCreated={onRefresh} />
        </div>
      )}
    </div>
  );
}

function ChapterTopicsBody({ chapter, gradeFilter, jumpTarget, refreshTree }) {
  const [topics, setTopics] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await ceephysicsApi.get(`/admin/curriculum/tree/chapter/${chapter.id}/children/`);
      setTopics(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);

  async function handleRefresh() {
    await load();
    await refreshTree();
  }

  if (loading) return <p className="text-xs text-[var(--color-text-muted)]">Loading topics…</p>;
  if (!topics) return null;

  return (
    <>
      {topics.length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">No topics yet.</p>}
      {topics.map((topic) => (
        <TopicBlock key={topic.id} topic={topic} siblings={topics} onRefresh={handleRefresh} jumpTarget={jumpTarget} gradeFilter={gradeFilter} />
      ))}
      <AddChildForm parentKind="chapter" parentId={chapter.id} siblingCount={topics.length} onCreated={handleRefresh} />
    </>
  );
}

export default function CurriculumManager({ courseId }) {
  return (
    <AcademicTree
      courseId={courseId}
      renderChapterBody={(chapter, helpers) => <ChapterTopicsBody chapter={chapter} {...helpers} />}
    />
  );
}
