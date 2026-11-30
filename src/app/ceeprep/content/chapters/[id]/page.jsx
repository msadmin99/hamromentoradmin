"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi, ceeprepUploadFields } from "@/lib/ceeprepApi";

const STATUS_OPTIONS = ["draft", "scheduled", "published"];

function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function LectureForm({ chapterId, onCreated }) {
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceeprepApi.post("/admin/lectures/", { chapter: chapterId, title });
      setTitle("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the lecture.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex gap-2 p-4">
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New lecture title" className="hm-input flex-1" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Create</button>
    </form>
  );
}

function LectureRow({ lecture, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(lecture.status);
  const [scheduledPublishAt, setScheduledPublishAt] = useState(toDatetimeLocalValue(lecture.scheduled_publish_at));
  const [isFreePreview, setIsFreePreview] = useState(lecture.is_free_preview);
  const [instructorName, setInstructorName] = useState(lecture.instructor_name || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notePreviewUrl, setNotePreviewUrl] = useState(null);

  async function saveMeta() {
    setBusy(true);
    setError("");
    try {
      await ceeprepApi.patch(`/admin/lectures/${lecture.id}/`, {
        status, is_free_preview: isFreePreview, instructor_name: instructorName,
        scheduled_publish_at: status === "scheduled" ? scheduledPublishAt : null,
      });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadThumbnail(file) {
    if (!file) return;
    setBusy(true);
    try {
      await ceeprepUploadFields(`/admin/lectures/${lecture.id}/thumbnail/`, "POST", { thumbnail: file });
      onChanged();
    } catch (err) {
      setError(err.message || "Thumbnail upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadNote(file) {
    if (!file) return;
    setBusy(true);
    try {
      await ceeprepUploadFields(`/admin/lectures/${lecture.id}/note/`, "POST", { file });
      onChanged();
    } catch (err) {
      setError(err.message || "Note upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function previewNote() {
    const data = await ceeprepApi.get(`/admin/lectures/${lecture.id}/note/preview/`);
    setNotePreviewUrl(data.url);
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {lecture.thumbnail && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={lecture.thumbnail} alt="" className="h-12 w-20 flex-none rounded-lg border border-[var(--color-border)] object-cover" />
          )}
          <div>
            <p className="text-sm font-semibold text-[var(--color-text)]">{lecture.title}</p>
            <p className="text-xs text-[var(--color-text-muted)]">Video: {lecture.video_status} · Notes: {lecture.note ? lecture.note.original_filename : "None"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
            lecture.status === "published" ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
          }`}>
            {lecture.status}
          </span>
          <button onClick={() => setExpanded((v) => !v)} className="hm-btn-outline text-xs">{expanded ? "Close" : "Manage"}</button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 flex flex-col gap-3 rounded-lg bg-[var(--color-surface-muted)] p-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="hm-input">
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">Can&apos;t publish until the video is uploaded via the offline pipeline and shows &quot;Uploaded to R2 and verified&quot;.</p>
          </div>
          {status === "scheduled" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Scheduled publish date/time</label>
              <input type="datetime-local" value={scheduledPublishAt} onChange={(e) => setScheduledPublishAt(e.target.value)} className="hm-input" />
            </div>
          )}
          <input value={instructorName} onChange={(e) => setInstructorName(e.target.value)} placeholder="Instructor name" className="hm-input" />
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-muted)]">
            <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
            Free preview (watchable without a subscription)
          </label>
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button onClick={saveMeta} disabled={busy} className="hm-btn-primary self-start text-xs">Save</button>

          <div className="border-t border-[var(--color-border)] pt-3">
            <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Thumbnail</p>
            <input type="file" accept="image/*" onChange={(e) => uploadThumbnail(e.target.files?.[0])} className="text-xs" />
          </div>

          <div className="border-t border-[var(--color-border)] pt-3">
            <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Notes (PDF)</p>
            <input type="file" accept="application/pdf" onChange={(e) => uploadNote(e.target.files?.[0])} className="text-xs" />
            {lecture.note && (
              <button onClick={previewNote} className="mt-1 block text-xs font-semibold text-brand-blue">Preview current notes PDF</button>
            )}
            {notePreviewUrl && (
              <a href={notePreviewUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block text-xs text-brand-blue underline">Open PDF (link expires in 5 min)</a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ChapterLecturesContent() {
  const { id } = useParams();
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    ceeprepApi.get(`/admin/lectures/?chapter=${id}`).then(setLectures).finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Lectures</h1>
      <LectureForm chapterId={id} onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : lectures.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No lectures yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {lectures.map((l) => <LectureRow key={l.id} lecture={l} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePrepChapterLecturesPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <ChapterLecturesContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
