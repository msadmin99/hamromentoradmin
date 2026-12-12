"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Lecture Management, design correction v2.0 (AAM-04b, 2026-12-08):
// replaces the old ChapterLectureList -- a compact, mostly read-only
// list of lectures per chapter (no inline pipeline/YouTube forms, no
// curriculum editing). "+ New lecture" is the only chapter-scoped
// action; everything else about one lecture happens in its own
// Builder. `plan` (optional): when given, the list is filtered to that
// plan's scope_lectures and a newly created lecture is auto-assigned
// to it -- this is how "Manage Complete Physics"/"Manage Crash Course"
// differ from the unfiltered Shared Lecture Library.

function formatDuration(seconds) {
  if (!seconds) return "—";
  const m = Math.round(seconds / 60);
  return `${m} min`;
}

function LectureRowCompact({ lecture }) {
  return (
    <Link
      href={`/ceephysics/lectures/${lecture.id}`}
      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 hover:bg-[var(--color-surface-muted)]"
    >
      <div className="flex min-w-0 items-center gap-3">
        {lecture.thumbnail ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={lecture.thumbnail} alt="" className="h-9 w-16 flex-none rounded border border-[var(--color-border)] object-cover" />
        ) : (
          <div className="h-9 w-16 flex-none rounded border border-dashed border-[var(--color-border)]" />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[var(--color-text)]">{lecture.title}</p>
          <p className="truncate text-[11px] text-[var(--color-text-muted)]">
            {formatDuration(lecture.video_duration_seconds)} · {lecture.video_status} · {(lecture.notes || []).length} note(s) ·{" "}
            {lecture.question_count || 0} MCQ(s)
          </p>
        </div>
      </div>
      <span
        className={`flex-none rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
          lecture.status === "published" ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
        }`}
      >
        {lecture.status}
      </span>
    </Link>
  );
}

function NewLectureForm({ chapterId, plan, onCreated }) {
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const lecture = await ceephysicsApi.post("/admin/lectures/", { chapter: chapterId, title: title.trim() });
      if (plan) {
        await ceephysicsApi.patch(`/admin/plans/${plan.id}/`, {
          scope_lectures: [...(plan.scope_lectures || []), lecture.id],
        });
      }
      await onCreated(lecture);
    } catch (err) {
      setError(err.message || "Couldn't create the lecture.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New lecture title" className="hm-input flex-1 py-1 text-xs" />
      <button type="submit" disabled={submitting} className="hm-btn-primary flex-none text-xs">+ New lecture</button>
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
    </form>
  );
}

export default function CompactLectureList({ chapter, plan, onPlanChanged }) {
  const [lectures, setLectures] = useState(null);
  const [search, setSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  async function load() {
    const data = await ceephysicsApi.get(`/admin/lectures/?chapter=${chapter.id}`);
    setLectures(data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);

  if (lectures === null) return <p className="text-xs text-[var(--color-text-muted)]">Loading lectures…</p>;

  const scoped = plan ? lectures.filter((l) => (plan.scope_lectures || []).includes(l.id)) : lectures;
  const filtered = search.trim()
    ? scoped.filter((l) => l.title.toLowerCase().includes(search.trim().toLowerCase()))
    : scoped;

  return (
    <div className="flex flex-col gap-2">
      {scoped.length > 3 && (
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter lectures in this chapter..." className="hm-input py-1 text-xs" />
      )}
      {filtered.length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">{search ? "No lectures match." : "No lectures yet."}</p>}
      {filtered.map((l) => <LectureRowCompact key={l.id} lecture={l} />)}

      <NewLectureForm
        chapterId={chapter.id}
        plan={plan}
        onCreated={async () => {
          await load();
          if (onPlanChanged) await onPlanChanged();
        }}
      />

      <button type="button" onClick={() => setShowAdvanced((v) => !v)} className="self-start text-[11px] text-[var(--color-text-muted)] hover:text-brand-blue">
        {showAdvanced ? "▾" : "▸"} Advanced: import lectures in bulk
      </button>
      {showAdvanced && (
        <div className="flex flex-col gap-2 rounded-lg border border-dashed border-[var(--color-border)] p-2">
          <Link href="/ceephysics/content/youtube-import" className="text-xs text-brand-blue underline">
            Bulk-import lectures from a YouTube playlist
          </Link>
          <p className="text-[10px] text-[var(--color-text-muted)]">
            To link an already-encoded video via manual pipeline log files (recovery path), open the lecture&apos;s own
            Builder → Video → Advanced.
          </p>
        </div>
      )}
    </div>
  );
}
