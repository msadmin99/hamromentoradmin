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

const VIDEO_PROVIDER_OPTIONS = [
  { value: "r2_hls", label: "R2 / HLS (premium pipeline)" },
  { value: "youtube", label: "YouTube (Grade-XII, free)" },
];

// Grade-XII module (G12-05, 2026-11-30): a lecture's notes/MCQs sections,
// each managed independently of the others -- matches the backend's own
// "Video/Notes/MCQs as three independent resource cards" design (G12-03).

function NotesManager({ lecture, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [previewUrls, setPreviewUrls] = useState({});

  async function uploadNote(file) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const isMain = !(lecture.notes || []).length;
      await ceeprepUploadFields(`/admin/lectures/${lecture.id}/notes/`, "POST", { file, is_main: String(isMain) });
      onChanged();
    } catch (err) {
      setError(err.message || "Note upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function promote(noteId) {
    await ceeprepApi.patch(`/admin/lectures/${lecture.id}/notes/${noteId}/`, { is_main: "true" });
    onChanged();
  }

  async function removeNote(noteId) {
    await ceeprepApi.del(`/admin/lectures/${lecture.id}/notes/${noteId}/`);
    onChanged();
  }

  async function previewNote(noteId) {
    const data = await ceeprepApi.get(`/admin/lectures/${lecture.id}/notes/${noteId}/preview/`);
    setPreviewUrls((prev) => ({ ...prev, [noteId]: data.url }));
  }

  return (
    <div className="border-t border-[var(--color-border)] pt-3">
      <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Notes (PDF) — multiple allowed, one marked Main</p>
      {(lecture.notes || []).map((note) => (
        <div key={note.id} className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface)] px-2 py-1.5">
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${note.is_main ? "bg-brand-blue/10 text-brand-blue" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
              {note.is_main ? "Main" : "Supplementary"}
            </span>
            <span className="text-xs text-[var(--color-text)]">{note.title || note.original_filename}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {previewUrls[note.id] ? (
              <a href={previewUrls[note.id]} target="_blank" rel="noopener noreferrer" className="text-brand-blue underline">Open</a>
            ) : (
              <button onClick={() => previewNote(note.id)} className="font-semibold text-brand-blue">Preview</button>
            )}
            {!note.is_main && <button onClick={() => promote(note.id)} className="font-semibold text-[var(--color-text-muted)]">Make main</button>}
            <button onClick={() => removeNote(note.id)} className="font-semibold text-brand-red">Remove</button>
          </div>
        </div>
      ))}
      <input type="file" accept="application/pdf" disabled={busy} onChange={(e) => uploadNote(e.target.files?.[0])} className="mt-2 text-xs" />
      {error && <p className="mt-1 text-xs text-brand-red">{error}</p>}
    </div>
  );
}

function QuestionsManager({ lecture, onChanged }) {
  const [assigned, setAssigned] = useState([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");

  function loadAssigned() {
    ceeprepApi.get(`/admin/lectures/${lecture.id}/questions/`).then(setAssigned);
  }

  useEffect(loadAssigned, [lecture.id]);

  async function runSearch(e) {
    e.preventDefault();
    if (!search.trim()) return;
    const data = await ceeprepApi.get(`/admin/qbank/questions/?search=${encodeURIComponent(search)}`);
    setResults(data);
  }

  async function assign(questionId) {
    setError("");
    try {
      const data = await ceeprepApi.post(`/admin/lectures/${lecture.id}/questions/`, { question_id: questionId });
      setAssigned(data);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't assign this question.");
    }
  }

  async function remove(membershipId) {
    await ceeprepApi.del(`/admin/lectures/${lecture.id}/questions/${membershipId}/`);
    loadAssigned();
    onChanged();
  }

  return (
    <div className="border-t border-[var(--color-border)] pt-3">
      <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">MCQs assigned to this lecture — pointers into QBank, never copies</p>
      {assigned.map((m) => (
        <div key={m.id} className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface)] px-2 py-1.5">
          <span className="text-xs text-[var(--color-text)]">#{m.question_id} — {m.question_text}</span>
          <button onClick={() => remove(m.id)} className="text-xs font-semibold text-brand-red">Remove</button>
        </div>
      ))}
      {assigned.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">No MCQs assigned yet.</p>}

      <form onSubmit={runSearch} className="mt-2 flex gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search QBank questions to assign..." className="hm-input flex-1 text-xs" />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>
      {error && <p className="mt-1 text-xs text-brand-red">{error}</p>}
      {results.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          {results.map((q) => (
            <div key={q.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface-muted)] px-2 py-1.5">
              <span className="text-xs text-[var(--color-text)]">#{q.id} ({q.subject_name} / {q.chapter_name}) — {q.text.slice(0, 80)}</span>
              <button onClick={() => assign(q.id)} className="text-xs font-semibold text-brand-blue">Assign</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LectureRow({ lecture, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(lecture.status);
  const [scheduledPublishAt, setScheduledPublishAt] = useState(toDatetimeLocalValue(lecture.scheduled_publish_at));
  const [isFreePreview, setIsFreePreview] = useState(lecture.is_free_preview);
  const [instructorName, setInstructorName] = useState(lecture.instructor_name || "");
  const [videoProvider, setVideoProvider] = useState(lecture.video_provider || "r2_hls");
  const [youtubeVideoId, setYoutubeVideoId] = useState(lecture.youtube_video_id || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [youtubeCheck, setYoutubeCheck] = useState(lecture.youtube_check || null);

  async function saveMeta() {
    setBusy(true);
    setError("");
    try {
      const updated = await ceeprepApi.patch(`/admin/lectures/${lecture.id}/`, {
        status, is_free_preview: isFreePreview, instructor_name: instructorName,
        scheduled_publish_at: status === "scheduled" ? scheduledPublishAt : null,
        video_provider: videoProvider,
        youtube_video_id: videoProvider === "youtube" ? youtubeVideoId : "",
      });
      if (updated.youtube_check) setYoutubeCheck(updated.youtube_check);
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
            <p className="text-xs text-[var(--color-text-muted)]">
              Video: {lecture.video_status} · Notes: {(lecture.notes || []).length} · MCQs: {lecture.question_count || 0}
            </p>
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
            <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
              {videoProvider === "youtube"
                ? "Can't publish until a valid YouTube video ID is set below."
                : "Can't publish until the video is uploaded via the offline pipeline and shows \"Uploaded to R2 and verified\"."}
            </p>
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Video source</label>
            <select value={videoProvider} onChange={(e) => setVideoProvider(e.target.value)} className="hm-input">
              {VIDEO_PROVIDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {videoProvider === "youtube" && (
              <>
                <input
                  value={youtubeVideoId} onChange={(e) => setYoutubeVideoId(e.target.value)}
                  placeholder="YouTube video ID (e.g. dQw4w9WgXcQ) or full URL"
                  className="hm-input mt-2"
                />
                {/* G12-10 (owner-authorized): mandatory embeddability/Made-for-Kids
                    check result, from the live verification run on save. */}
                {youtubeCheck && youtubeCheck.status === "checked" && (
                  <p className={`mt-1 text-[11px] font-semibold ${youtubeCheck.eligible ? "text-brand-green" : "text-brand-red"}`}>
                    {youtubeCheck.eligible ? "✓ Verified embeddable" : "✗ Not embeddable or not public/unlisted — publishing is blocked"}
                    {youtubeCheck.made_for_kids && " · Marked Made for Kids (privacy protections applied automatically)"}
                  </p>
                )}
                {youtubeCheck && youtubeCheck.status === "not_configured" && (
                  <p className="mt-1 text-[11px] font-semibold text-brand-red">⚠ YouTube verification isn&apos;t configured on this server yet.</p>
                )}
                {youtubeCheck && youtubeCheck.status === "error" && (
                  <p className="mt-1 text-[11px] font-semibold text-brand-red">⚠ {youtubeCheck.detail || "Couldn't verify this video."}</p>
                )}
              </>
            )}
          </div>

          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button onClick={saveMeta} disabled={busy} className="hm-btn-primary self-start text-xs">Save</button>

          <div className="border-t border-[var(--color-border)] pt-3">
            <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Thumbnail</p>
            <input type="file" accept="image/*" onChange={(e) => uploadThumbnail(e.target.files?.[0])} className="text-xs" />
          </div>

          <NotesManager lecture={lecture} onChanged={onChanged} />
          <QuestionsManager lecture={lecture} onChanged={onChanged} />
        </div>
      )}
    </div>
  );
}

function ChapterLecturesContent() {
  const { id } = useParams();
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  function load() {
    setLoading(true);
    const query = search ? `&search=${encodeURIComponent(search)}` : "";
    ceeprepApi.get(`/admin/lectures/?chapter=${id}${query}`).then(setLectures).finally(() => setLoading(false));
  }

  useEffect(load, [id, search]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Lectures</h1>
      <LectureForm chapterId={id} onCreated={load} />
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search lectures by title..." className="hm-input" />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : lectures.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{search ? "No lectures match." : "No lectures yet."}</p>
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
