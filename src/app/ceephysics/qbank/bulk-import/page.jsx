"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import BulkImportMcq from "@/components/ceephysics/BulkImportMcq";
import QbankNav from "@/components/ceephysics/QbankNav";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// 2026-12-09: a ZIP/JSON upload (unlike a legacy CSV with its own
// subject/chapter columns) always needs a container_id -- without one
// this page had no way to supply it at all, so any ZIP upload here
// 400'd with "container_id is required for a ZIP upload." every time.
// An optional ?container_id=<qbank chapter id> query param pre-fills
// it (from a chapter page's own "Bulk import this chapter" link --
// the owner's own "automatic destination selection from a chapter").
//
// Bulk Import Centre acceptance (2026-12-09): arriving here *without*
// a container_id (the "global" entry point) previously had no way to
// supply one at all -- a ZIP/JSON upload from here always failed. This
// adds a real Subject/Chapter picker for that case (the owner's own
// "academic destination selection" requirement), while a plain CSV
// with its own subject/chapter columns can still skip it entirely.
//
// Separately, an *optional* Curriculum chapter -> Topic -> Subtopic
// picker ("allow chapter-level importing when appropriate and optional
// Topic/Subtopic classification during import") reuses the existing
// faculty-managed catalog hierarchy -- independent of the storage
// chapter above, and independent of whether that came from the URL or
// the picker. Left blank, imported questions are simply classified
// later via the existing individual/bulk reclassification tools
// ("subsequent academic review"), exactly as before this existed.
function QbankBulkImportContent() {
  const params = useSearchParams();
  const urlContainerId = params.get("container_id");

  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [chapterId, setChapterId] = useState(urlContainerId || "");

  const [unifiedChapters, setUnifiedChapters] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [unifiedChapterId, setUnifiedChapterId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [subtopicId, setSubtopicId] = useState("");

  useEffect(() => {
    if (urlContainerId) return; // already resolved via the URL -- no picker needed
    ceephysicsApi.get("/admin/qbank/subjects/").then(setSubjects).catch(() => undefined);
  }, [urlContainerId]);

  useEffect(() => {
    const request = subjectId ? ceephysicsApi.get(`/admin/qbank/chapters/?subject=${subjectId}`) : Promise.resolve([]);
    request.then(setChapters).catch(() => setChapters([]));
  }, [subjectId]);

  useEffect(() => {
    ceephysicsApi.get("/admin/content-chapters/").then(setUnifiedChapters).catch(() => undefined);
  }, []);

  useEffect(() => {
    const request = unifiedChapterId ? ceephysicsApi.get(`/admin/content-topics/?chapter=${unifiedChapterId}`) : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [unifiedChapterId]);

  useEffect(() => {
    const request = topicId ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${topicId}`) : Promise.resolve([]);
    request.then(setSubtopics).catch(() => setSubtopics([]));
  }, [topicId]);

  return (
    <>
      <div className="px-4 pt-4 sm:px-6 sm:pt-6"><QbankNav /></div>
      {!urlContainerId && (
        <div className="mx-4 mb-2 hm-card flex flex-wrap items-end gap-2 p-3 sm:mx-6">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Academic destination (optional for CSV)</span>
            <select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setChapterId(""); }} className="hm-input w-auto">
              <option value="">— Choose subject —</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Chapter</span>
            <select value={chapterId} onChange={(e) => setChapterId(e.target.value)} disabled={!subjectId} className="hm-input w-auto">
              <option value="">— Choose chapter —</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            Required for ZIP/JSON uploads. A plain CSV with its own subject/chapter columns can skip this.
          </p>
        </div>
      )}

      <div className="mx-4 mb-2 hm-card flex flex-wrap items-end gap-2 p-3 sm:mx-6">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Curriculum chapter (optional)</span>
          <select
            value={unifiedChapterId}
            onChange={(e) => { setUnifiedChapterId(e.target.value); setTopicId(""); setSubtopicId(""); }}
            className="hm-input w-auto"
          >
            <option value="">— Unmapped —</option>
            {unifiedChapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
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
          Optional -- applies this classification to every question in this import. Leave blank to classify later via
          the Library&apos;s individual/bulk reclassification.
        </p>
      </div>

      <BulkImportMcq
        key={chapterId || "no-chapter"}
        destination="qbank"
        title="Bulk MCQ Upload"
        containerId={chapterId ? Number(chapterId) : undefined}
        unifiedChapterId={unifiedChapterId ? Number(unifiedChapterId) : undefined}
        topicId={topicId ? Number(topicId) : undefined}
        subtopicId={subtopicId ? Number(subtopicId) : undefined}
      />
    </>
  );
}

export default function CeePhysicsBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <QbankBulkImportContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
