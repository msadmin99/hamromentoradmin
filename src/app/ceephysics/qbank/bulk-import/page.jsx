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
// One real Chapter picker, not two (2026-12-24, owner-reported
// confusion): qbank.Chapter (storage) and catalog.Chapter (curriculum
// classification) are still two separate backend fields, but
// qbank.Chapter now carries a real, persisted `unified_chapter` FK
// (set by reconcile_curriculum, or editable on the Chapter page) --
// so Topic/Subtopic are derived straight from the one Chapter chosen
// above, never a second chapter dropdown. Unlike the earlier name-match
// approach, this stays correct even if either chapter is later renamed.
function QbankBulkImportContent() {
  const params = useSearchParams();
  const urlContainerId = params.get("container_id");

  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  // Curriculum chapters with no qbank.Chapter yet under the selected
  // Subject (2026-12-26, owner-approved inline sync): offered in the
  // same dropdown, clearly labeled, and only ever turned into a real
  // qbank.Chapter when the admin actually picks one -- never just
  // because the dropdown was opened.
  const [missingChapters, setMissingChapters] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [chapterId, setChapterId] = useState(urlContainerId || "");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");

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
    setSyncError("");
    if (!subjectId) {
      setChapters([]);
      setMissingChapters([]);
      return;
    }
    ceephysicsApi.get(`/admin/qbank/chapters/?subject=${subjectId}&include_missing=1`)
      .then((data) => {
        setChapters(data.chapters);
        setMissingChapters(data.missing_catalog_chapters);
      })
      .catch(() => { setChapters([]); setMissingChapters([]); });
  }, [subjectId]);

  // A missing entry is selected as "new:<catalog_chapter_id>" -- resolve
  // it to a real qbank.Chapter (creating it if needed) before letting it
  // flow into the normal chapterId state everything else already reads.
  const handleChapterSelect = async (value) => {
    setSyncError("");
    if (!value.startsWith("new:")) {
      setChapterId(value);
      return;
    }
    const catalogChapterId = Number(value.slice(4));
    setSyncing(true);
    try {
      const created = await ceephysicsApi.post("/admin/qbank/chapters/sync-from-catalog/", {
        subject: Number(subjectId), catalog_chapter: catalogChapterId,
      });
      setChapters((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setMissingChapters((prev) => prev.filter((m) => m.catalog_chapter_id !== catalogChapterId));
      setChapterId(String(created.id));
    } catch (err) {
      setSyncError(err?.message || "Could not link this chapter to QBank. Please try again.");
    } finally {
      setSyncing(false);
    }
  };

  // Derive the curriculum classification from the selected storage
  // chapter's own persisted unified_chapter link -- works the same
  // whether the chapter arrived via the picker above or the
  // ?container_id= URL param (the detail endpoint always has it).
  useEffect(() => {
    if (!chapterId) {
      setUnifiedChapterId("");
      setTopicId("");
      setSubtopicId("");
      return;
    }
    ceephysicsApi.get(`/admin/qbank/chapters/${chapterId}/`)
      .then((chapter) => setUnifiedChapterId(chapter.unified_chapter ? String(chapter.unified_chapter) : ""))
      .catch(() => setUnifiedChapterId(""));
    setTopicId("");
    setSubtopicId("");
  }, [chapterId]);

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
            <span className="font-semibold text-[var(--color-text-muted)]">Subject</span>
            <select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setChapterId(""); }} className="hm-input w-auto">
              <option value="">— Choose subject —</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Chapter</span>
            <select
              value={chapterId}
              onChange={(e) => handleChapterSelect(e.target.value)}
              disabled={!subjectId || syncing}
              className="hm-input w-auto"
            >
              <option value="">— Choose chapter —</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              {missingChapters.map((m) => (
                <option key={`new:${m.catalog_chapter_id}`} value={`new:${m.catalog_chapter_id}`}>
                  {m.name} (Not yet in QBank)
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            {syncing
              ? "Linking this chapter to QBank…"
              : "Required for ZIP/JSON uploads. A plain CSV with its own subject/chapter columns can skip this."}
          </p>
          {syncError && <p className="text-xs text-[var(--color-danger,#b91c1c)]">{syncError}</p>}
        </div>
      )}

      <div className="mx-4 mb-2 hm-card flex flex-wrap items-end gap-2 p-3 sm:mx-6">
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
          {chapterId && !unifiedChapterId
            ? "This chapter isn't linked to the curriculum yet -- questions will stay unmapped. Link it from the Chapter page, or classify individually afterward."
            : "Optional -- applies this classification to every question in this import. Leave blank to classify later via the Library's individual/bulk reclassification."}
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
