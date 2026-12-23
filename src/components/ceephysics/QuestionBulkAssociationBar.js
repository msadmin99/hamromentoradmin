"use client";

import { useEffect, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import LecturePickerDialog from "./LecturePickerDialog";
import QadSetPickerDialog from "./QadSetPickerDialog";

// Shared bulk Lecture/QAD-set association bar (2026-12-09): originally
// built inline in the QBank chapter page, extracted here so the new
// Question Library page reuses the exact same component instead of a
// second copy of the same logic.
export default function QuestionBulkAssociationBar({ selectedIds, onClearSelection, onDone }) {
  const [lecturePickerOpen, setLecturePickerOpen] = useState(false);
  const [qadPickerOpen, setQadPickerOpen] = useState(false);
  const [reclassifyOpen, setReclassifyOpen] = useState(false);
  const [unifiedChapters, setUnifiedChapters] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [reclassifyChapter, setReclassifyChapter] = useState("");
  const [reclassifyTopic, setReclassifyTopic] = useState("");
  const [reclassifySubtopic, setReclassifySubtopic] = useState("");
  const [reclassifying, setReclassifying] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!reclassifyOpen) return;
    ceephysicsApi.get("/admin/content-chapters/").then(setUnifiedChapters).catch(() => undefined);
  }, [reclassifyOpen]);

  useEffect(() => {
    const request = reclassifyChapter ? ceephysicsApi.get(`/admin/content-topics/?chapter=${reclassifyChapter}`) : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [reclassifyChapter]);

  useEffect(() => {
    const request = reclassifyTopic ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${reclassifyTopic}`) : Promise.resolve([]);
    request.then(setSubtopics).catch(() => setSubtopics([]));
  }, [reclassifyTopic]);

  async function applyReclassify() {
    setReclassifying(true);
    setError("");
    try {
      const data = await ceephysicsApi.post("/admin/qbank/questions/bulk-reclassify/", {
        question_ids: Array.from(selectedIds),
        unified_chapter: reclassifyChapter || null, topic: reclassifyTopic || null, subtopic: reclassifySubtopic || null,
      });
      setResult({ reclassified: data.updated });
      setReclassifyOpen(false);
      onDone();
    } catch (err) {
      setError(err.message || "Couldn't reclassify the selected questions.");
    } finally {
      setReclassifying(false);
    }
  }

  async function attachLectures(lectureIds) {
    setError("");
    try {
      const data = await ceephysicsApi.post("/admin/qbank/questions/bulk-attach-lectures/", {
        question_ids: Array.from(selectedIds), lecture_ids: lectureIds,
      });
      setResult(data);
      onDone();
    } catch (err) {
      setError(err.message || "Couldn't attach the selected questions.");
      throw err;
    }
  }

  async function attachQadSets(qadSetIds) {
    setError("");
    try {
      const data = await ceephysicsApi.post("/admin/qbank/questions/bulk-attach-qad-sets/", {
        question_ids: Array.from(selectedIds), qad_set_ids: qadSetIds,
      });
      setResult(data);
      onDone();
    } catch (err) {
      setError(err.message || "Couldn't attach the selected questions.");
      throw err;
    }
  }

  async function applyBulkPublish() {
    setPublishing(true);
    setError("");
    try {
      const data = await ceephysicsApi.post("/admin/qbank/questions/bulk-publish/", {
        question_ids: Array.from(selectedIds),
      });
      setResult({ published: data.published, already_active: data.already_active });
      setPublishOpen(false);
      onDone();
    } catch (err) {
      setError(err.message || "Couldn't publish the selected questions.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="hm-card flex flex-col gap-3 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-[var(--color-text)]">{selectedIds.size} question(s) selected</span>
        <button onClick={onClearSelection} className="hm-btn-outline text-xs">Clear selection</button>
        <button onClick={() => setLecturePickerOpen(true)} className="hm-btn-primary text-xs">Bulk attach to lecture(s)</button>
        <button onClick={() => setQadPickerOpen(true)} className="hm-btn-primary text-xs">Bulk attach to QAD set(s)</button>
        <button onClick={() => setReclassifyOpen((v) => !v)} className="hm-btn-primary text-xs">Bulk reclassify</button>
        <button onClick={() => setPublishOpen((v) => !v)} className="hm-btn-outline text-xs text-brand-red">Publish selected (skip faculty review)</button>
        {result && (
          <span className="text-xs text-brand-green">
            {result.reclassified != null
              ? `Reclassified ${result.reclassified} question(s).`
              : result.published != null
              ? `Published ${result.published} question(s)${result.already_active > 0 ? ` (${result.already_active} were already published)` : ""}.`
              : `Attached ${result.created} new association(s)${result.skipped_existing > 0 ? `, ${result.skipped_existing} already existed` : ""}.`}
          </span>
        )}
        {error && <span className="text-xs text-brand-red">{error}</span>}
      </div>

      {reclassifyOpen && (
        <div className="flex flex-wrap items-end gap-2 border-t border-[var(--color-border)] pt-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Curriculum chapter</span>
            <select
              value={reclassifyChapter}
              onChange={(e) => { setReclassifyChapter(e.target.value); setReclassifyTopic(""); setReclassifySubtopic(""); }}
              className="hm-input w-auto"
            >
              <option value="">— Unmapped —</option>
              {unifiedChapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Topic</span>
            <select
              value={reclassifyTopic}
              onChange={(e) => { setReclassifyTopic(e.target.value); setReclassifySubtopic(""); }}
              disabled={!reclassifyChapter} className="hm-input w-auto"
            >
              <option value="">— No topic —</option>
              {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Subtopic</span>
            <select value={reclassifySubtopic} onChange={(e) => setReclassifySubtopic(e.target.value)} disabled={!reclassifyTopic} className="hm-input w-auto">
              <option value="">— No subtopic —</option>
              {subtopics.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <button onClick={applyReclassify} disabled={reclassifying} className="hm-btn-primary text-xs">
            {reclassifying ? "Applying..." : `Apply to ${selectedIds.size} question(s)`}
          </button>
        </div>
      )}

      {publishOpen && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-3">
          <span className="text-xs text-[var(--color-text-muted)]">
            Publishes {selectedIds.size} question(s) immediately, live to students. Their review status is
            left as-is (AI-verified/draft) so faculty can still review and approve them later — this only
            skips the normal publish-after-approval order.
          </span>
          <button onClick={applyBulkPublish} disabled={publishing} className="hm-btn-primary text-xs bg-brand-red border-brand-red">
            {publishing ? "Publishing..." : `Confirm: publish ${selectedIds.size} question(s) now`}
          </button>
        </div>
      )}

      {lecturePickerOpen && (
        <LecturePickerDialog
          title={`Attach ${selectedIds.size} question(s) to lecture(s)`}
          onConfirm={attachLectures}
          onClose={() => setLecturePickerOpen(false)}
        />
      )}
      {qadPickerOpen && (
        <QadSetPickerDialog
          title={`Attach ${selectedIds.size} question(s) to QAD set(s)`}
          onConfirm={attachQadSets}
          onClose={() => setQadPickerOpen(false)}
        />
      )}
    </div>
  );
}
