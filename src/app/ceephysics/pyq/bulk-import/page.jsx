"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import BulkImportMcq from "@/components/ceephysics/BulkImportMcq";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Mirrors qbank/bulk-import/page.jsx's own container picker (AAM-PYQ-01):
// a ZIP/JSON/.docx upload always needs a container_id (here, an
// ExamYear), which this page previously had no way to supply at all --
// only the legacy per-row CSV mode (its own exam_board/exam_year
// columns) worked. An optional ?container_id=<exam year id>&label=...
// pre-fills it (from an exam year's own "Bulk upload questions for this
// year" link); arriving without one (the global "Bulk upload PYQ
// papers" entry point) shows a real Exam board -> Exam year picker.
//
// PYQ/QBank bulk-import parity (owner-reported inconsistency,
// 2026-12-26): qbank/bulk-import/page.jsx already lets an admin apply
// an optional whole-batch Topic/Subtopic curriculum classification
// (deriving the chapter automatically from the qbank.Chapter container
// picked above it) -- qbank/bulk_import.py's commit_batch() already
// writes `unified_chapter_id`/`topic_id`/`subtopic_id` identically for
// `destination='pyq'` as it does for `destination='qbank'`
// (BulkImportParseView itself applies this classification with no
// destination restriction at all), and BulkImportMcq already accepts
// these same three props for any destination -- this page was simply
// never updated to expose the picker. Unlike QBank, a PYQ ExamYear
// (board + year) has no inherent chapter link to derive from, so this
// reuses the direct catalog-chapter picker pattern already established
// elsewhere in this app (QuestionBulkAssociationBar.js, the Question
// edit page) -- /admin/content-chapters/ -- rather than QBank's
// derive-from-container approach.
function PyqBulkImportContent() {
  const params = useSearchParams();
  const urlContainerId = params.get("container_id");
  const urlLabel = params.get("label");

  const [boards, setBoards] = useState([]);
  const [years, setYears] = useState([]);
  const [boardId, setBoardId] = useState("");
  const [yearId, setYearId] = useState(urlContainerId || "");

  const [catalogChapters, setCatalogChapters] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [unifiedChapterId, setUnifiedChapterId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [subtopicId, setSubtopicId] = useState("");

  useEffect(() => {
    if (urlContainerId) return; // already resolved via the URL -- no picker needed
    ceephysicsApi.get("/admin/pyq/boards/").then(setBoards).catch(() => undefined);
  }, [urlContainerId]);

  useEffect(() => {
    const request = boardId ? ceephysicsApi.get(`/admin/pyq/years/?exam_board=${boardId}`) : Promise.resolve([]);
    request.then(setYears).catch(() => setYears([]));
  }, [boardId]);

  useEffect(() => {
    ceephysicsApi.get("/admin/content-chapters/").then(setCatalogChapters).catch(() => setCatalogChapters([]));
  }, []);

  useEffect(() => {
    const request = unifiedChapterId ? ceephysicsApi.get(`/admin/content-topics/?chapter=${unifiedChapterId}`) : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [unifiedChapterId]);

  useEffect(() => {
    const request = topicId ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${topicId}`) : Promise.resolve([]);
    request.then(setSubtopics).catch(() => setSubtopics([]));
  }, [topicId]);

  const pickedYear = years.find((y) => String(y.id) === String(yearId));
  const containerLabel = urlLabel || (pickedYear ? `${pickedYear.exam_board_name} ${pickedYear.year}` : undefined);

  return (
    <>
      {!urlContainerId && (
        <div className="mx-4 mt-4 mb-2 hm-card flex flex-wrap items-end gap-2 p-3 sm:mx-6">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Academic destination (optional for CSV)</span>
            <select value={boardId} onChange={(e) => { setBoardId(e.target.value); setYearId(""); }} className="hm-input w-auto">
              <option value="">— Choose exam board —</option>
              {boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Exam year</span>
            <select value={yearId} onChange={(e) => setYearId(e.target.value)} disabled={!boardId} className="hm-input w-auto">
              <option value="">— Choose year —</option>
              {years.map((y) => <option key={y.id} value={y.id}>{y.year}</option>)}
            </select>
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            Required for ZIP/JSON/.docx uploads. A plain CSV with its own exam_board/exam_year columns can skip this.
          </p>
        </div>
      )}

      <div className="mx-4 mb-2 hm-card flex flex-wrap items-end gap-2 p-3 sm:mx-6">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Curriculum chapter</span>
          <select
            value={unifiedChapterId}
            onChange={(e) => { setUnifiedChapterId(e.target.value); setTopicId(""); setSubtopicId(""); }}
            className="hm-input w-auto"
          >
            <option value="">— Unmapped —</option>
            {catalogChapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Topic</span>
          <select value={topicId} onChange={(e) => { setTopicId(e.target.value); setSubtopicId(""); }} disabled={!unifiedChapterId} className="hm-input w-auto">
            <option value="">— No topic —</option>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Subtopic</span>
          <select value={subtopicId} onChange={(e) => setSubtopicId(e.target.value)} disabled={!topicId} className="hm-input w-auto">
            <option value="">— No subtopic —</option>
            {subtopics.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <p className="text-xs text-[var(--color-text-muted)]">
          Optional -- applies this curriculum classification to every question in this import, same as QBank&apos;s
          own bulk importer. A PYQ paper isn&apos;t tied to one chapter the way a QBank chapter is, so this is picked
          directly here rather than derived from the exam year above. Leave blank to classify later via the
          Library&apos;s individual/bulk reclassification.
        </p>
      </div>

      <BulkImportMcq
        key={yearId || "no-year"}
        destination="pyq"
        title="Bulk Upload PYQ Papers"
        containerId={yearId ? Number(yearId) : undefined}
        containerLabel={containerLabel}
        unifiedChapterId={unifiedChapterId ? Number(unifiedChapterId) : undefined}
        topicId={topicId ? Number(topicId) : undefined}
        subtopicId={subtopicId ? Number(subtopicId) : undefined}
      />
    </>
  );
}

export default function CeePhysicsPyqBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <PyqBulkImportContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
