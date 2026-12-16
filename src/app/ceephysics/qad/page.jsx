"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import { extractYoutubeVideoId } from "@/lib/youtubeVideoId";

// QAD Management, design correction v2.0 (AAM-08, 2026-12-08):
// reorganized from "one flat list of every set" into chapter-grouped
// expandable cards (matching the visual language established by
// Curriculum/Lecture Management), with search across all sets. QAD's
// own academic purpose and mechanics are UNCHANGED -- a themed set of
// existing qbank.Question rows (never duplicated) plus one YouTube
// solution video, common to both Complete Physics and Crash Course
// (v2.1 §6, no per-package division here, ever). QAD has no Course
// FK/draft-publish state machine by design -- not something this pass
// invents.

function QuestionPicker({ chapterId, onAdd }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);

  async function runSearch(e) {
    e.preventDefault();
    const data = await ceephysicsApi.get(`/admin/qbank/questions/?chapter=${chapterId}&search=${encodeURIComponent(search)}`);
    setResults(data);
  }

  return (
    <div className="flex flex-col gap-2">
      <form onSubmit={runSearch} className="flex gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this chapter's questions" className="hm-input flex-1 text-xs" />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>
      {results.map((q) => (
        <div key={q.id} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs">
          <span className="text-[var(--color-text)]">{q.text}</span>
          <button onClick={() => onAdd(q.id)} className="font-semibold text-brand-blue">Add</button>
        </div>
      ))}
    </div>
  );
}

function SetCard({ set, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  function loadDetail() {
    ceephysicsApi.get(`/admin/qad/sets/${set.id}/`).then(setDetail);
  }

  function toggle() {
    setExpanded((v) => !v);
    if (!detail) loadDetail();
  }

  async function addQuestion(questionId) {
    setError("");
    try {
      const updated = await ceephysicsApi.post(`/admin/qad/sets/${set.id}/questions/`, { question_id: questionId });
      setDetail(updated);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't add this question.");
    }
  }

  async function removeQuestion(membershipId) {
    await ceephysicsApi.del(`/admin/qad/sets/${set.id}/questions/${membershipId}/`);
    loadDetail();
    onChanged();
  }

  async function move(index, direction) {
    const ids = detail.questions.map((q) => q.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const updated = await ceephysicsApi.post(`/admin/qad/sets/${set.id}/reorder/`, { membership_ids: ids });
    setDetail(updated);
  }

  async function toggleFreePreview() {
    await ceephysicsApi.patch(`/admin/qad/sets/${set.id}/`, { is_free_preview: !set.is_free_preview });
    onChanged();
  }

  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={toggle} className="flex min-w-0 items-center gap-2 text-left">
          <span className="w-4 flex-none text-center text-xs text-[var(--color-text-muted)]">{expanded ? "▾" : "▸"}</span>
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              {set.is_free_preview && <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[9px] font-bold uppercase text-brand-blue">Free sample</span>}
              <span className="truncate text-sm font-medium text-[var(--color-text)]">{set.title}</span>
            </span>
            <span className="block text-[11px] text-[var(--color-text-muted)]">{set.question_count} question(s)</span>
          </span>
        </button>
        <button onClick={toggleFreePreview} className="flex-none text-[11px] font-semibold text-[var(--color-text-muted)] hover:text-brand-blue">
          {set.is_free_preview ? "Unmark sample" : "Mark sample"}
        </button>
      </div>
      {expanded && detail && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[var(--color-border)] pt-3">
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <Link
            href={`/ceephysics/bulk-import?destination=qad&container_id=${set.id}&label=${encodeURIComponent(set.title)}`}
            className="hm-btn-outline self-start text-xs"
          >
            Bulk upload MCQs
          </Link>
          {detail.questions.map((q, i) => (
            <div key={q.id} className="flex items-center justify-between rounded-lg bg-[var(--color-surface-muted)] px-3 py-2 text-xs">
              <span className="flex min-w-0 items-start gap-1 text-[var(--color-text)]">
                <span className="flex-none">{i + 1}.</span>
                <MixedMathText html={q.question_text} />
              </span>
              <div className="flex items-center gap-2">
                <Link href={`/ceephysics/explanation/${q.question_id}`} className="font-semibold text-brand-blue">Explanation →</Link>
                <button onClick={() => move(i, -1)} className="text-[var(--color-text-muted)]">↑</button>
                <button onClick={() => move(i, 1)} className="text-[var(--color-text-muted)]">↓</button>
                <button onClick={() => removeQuestion(q.id)} className="font-semibold text-brand-red">Remove</button>
              </div>
            </div>
          ))}
          <QuestionPicker chapterId={set.chapter} onAdd={addQuestion} />
        </div>
      )}
    </div>
  );
}

function NewSetForm({ chapterId, onCreated }) {
  const [title, setTitle] = useState("");
  const [youtubeId, setYoutubeId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/qad/sets/", { chapter: chapterId, title, youtube_video_id: extractYoutubeVideoId(youtubeId), is_active: true });
      setTitle("");
      setYoutubeId("");
      await onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the set.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] px-3 py-2">
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New set title" className="hm-input flex-1 py-1 text-xs" />
      <input required value={youtubeId} onChange={(e) => setYoutubeId(e.target.value)} placeholder="YouTube video ID or URL" className="hm-input w-40 py-1 text-xs" />
      <button type="submit" disabled={submitting} className="hm-btn-primary flex-none text-xs">+ New QAD set</button>
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
    </form>
  );
}

function ChapterGroup({ chapter, sets, onChanged }) {
  const [expanded, setExpanded] = useState(sets.length > 0);

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
      <button type="button" onClick={() => setExpanded((v) => !v)} className="flex w-full items-center gap-2 bg-white px-3 py-2 text-left">
        <span className="w-4 flex-none text-center text-xs text-[var(--color-text-muted)]">{expanded ? "▾" : "▸"}</span>
        <span className="text-sm font-semibold text-[var(--color-text)]">{chapter.name}</span>
        <span className="ml-auto text-[11px] text-[var(--color-text-muted)]">{sets.length} set(s)</span>
      </button>
      {expanded && (
        <div className="flex flex-col gap-2 p-3">
          {sets.length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">No QAD sets yet in this chapter.</p>}
          {sets.map((s) => <SetCard key={s.id} set={s} onChanged={onChanged} />)}
          <NewSetForm chapterId={chapter.id} onCreated={onChanged} />
        </div>
      )}
    </div>
  );
}

function QadContent() {
  const params = useSearchParams();
  const [sets, setSets] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  // Direct QBank-to-QAD assignment (2026-12-09): "navigate directly to
  // the associated QAD set" -- this page has no per-set URL of its own
  // (sets expand in place, not a separate route), so an optional
  // ?search= pre-fills the existing title filter instead of adding one,
  // narrowing straight down to the set the admin came here to find.
  const [query, setQuery] = useState(params.get("search") || "");

  function load() {
    setLoading(true);
    return Promise.all([ceephysicsApi.get("/admin/qad/sets/"), ceephysicsApi.get("/admin/qbank/chapters/")])
      .then(([s, c]) => { setSets(s); setChapters(c); })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const groups = useMemo(() => {
    const bySubject = {};
    for (const chapter of chapters) {
      const chapterSets = sets.filter((s) => s.chapter === chapter.id && (!normalizedQuery || s.title.toLowerCase().includes(normalizedQuery)));
      if (normalizedQuery && chapterSets.length === 0) continue;
      (bySubject[chapter.subject_name] = bySubject[chapter.subject_name] || []).push({ chapter, chapterSets });
    }
    return bySubject;
  }, [chapters, sets, normalizedQuery]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">QAD Management</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Themed MCQ sets with one YouTube solution video each — common to Complete Physics and Crash Course.
        </p>
      </div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search QAD sets by title..." className="hm-input max-w-xs text-xs" />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : (
        Object.entries(groups).map(([subjectName, chapterGroups]) => (
          <div key={subjectName} className="flex flex-col gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">{subjectName}</p>
            {chapterGroups.map(({ chapter, chapterSets }) => (
              <ChapterGroup key={chapter.id} chapter={chapter} sets={chapterSets} onChanged={load} />
            ))}
          </div>
        ))
      )}
    </div>
  );
}

export default function CeePhysicsQadPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <QadContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
