"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import EditableName from "@/components/EditableName";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

// Integrated Lecture Builder (AAM-04, 2026-12-08): one page for
// everything about one lecture (basic info/video/PDF notes/MCQs/course
// assignment/publish/preview) -- redesign target was "the administrator
// must not need to visit multiple unrelated admin pages to prepare one
// complete lecture." Section components below are lifted near-verbatim
// from the old content/chapters/[id]/page.jsx (NotesManager,
// QuestionsManager, VideoPreviewPlayer, the pipeline/YouTube forms),
// reusing every existing endpoint unmodified except AdminLectureSerializer
// gaining two read-only fields (video_available_renditions/
// video_duration_seconds) that already existed in the DB but were never
// surfaced here.

const STATUS_OPTIONS = ["draft", "scheduled", "published"];
const VIDEO_PROVIDER_OPTIONS = [
  { value: "r2_hls", label: "R2 / HLS (premium pipeline)" },
  { value: "youtube", label: "YouTube (Grade-XII, free)" },
];

function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Section({ title, subtitle, children }) {
  return (
    <div className="hm-card flex flex-col gap-3 p-4">
      <div>
        <p className="text-sm font-bold text-[var(--color-text)]">{title}</p>
        {subtitle && <p className="text-xs text-[var(--color-text-muted)]">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

function BasicInfoSection({ lecture, onSaved }) {
  const [title, setTitle] = useState(lecture.title);
  const [description, setDescription] = useState(lecture.description || "");
  const [instructorName, setInstructorName] = useState(lecture.instructor_name || "");
  const [order, setOrder] = useState(lecture.order);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/`, {
        title, description, instructor_name: instructorName, order: Number(order),
      });
      await onSaved();
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="A. Basic Information">
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-semibold text-[var(--color-text-muted)]">Title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="hm-input" />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-semibold text-[var(--color-text-muted)]">Description</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="hm-input" />
      </label>
      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Faculty / instructor</span>
          <input value={instructorName} onChange={(e) => setInstructorName(e.target.value)} className="hm-input" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Sequence order</span>
          <input type="number" value={order} onChange={(e) => setOrder(e.target.value)} className="hm-input w-24" />
        </label>
      </div>
      <p className="text-[11px] text-[var(--color-text-muted)]">
        Academic classification (subject/unit/chapter) and reordering within the chapter are managed from{" "}
        <Link href="/ceephysics/curriculum" className="text-brand-blue underline">Curriculum Management</Link>.
      </p>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>
    </Section>
  );
}

let hlsJsLoadPromise = null;
function loadHlsJs() {
  if (typeof window !== "undefined" && window.Hls) return Promise.resolve(window.Hls);
  if (!hlsJsLoadPromise) {
    hlsJsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js";
      script.onload = () => resolve(window.Hls);
      script.onerror = () => reject(new Error("Couldn't load the HLS player library."));
      document.head.appendChild(script);
    });
  }
  return hlsJsLoadPromise;
}

function VideoPreviewPlayer({ lectureId }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function openPreview() {
    setOpen(true);
    setError("");
    setLoading(true);
    try {
      const { token, manifest_path, video_base_url } = await ceephysicsApi.get(`/admin/lectures/${lectureId}/video/preview-token/`);
      const streamUrl = `${video_base_url}/${manifest_path}?token=${encodeURIComponent(token)}`;
      const Hls = await loadHlsJs();
      const video = document.getElementById(`preview-video-${lectureId}`);
      if (!video) return;
      if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(streamUrl);
        hls.attachMedia(video);
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = streamUrl;
      } else {
        throw new Error("This browser can't play HLS video.");
      }
    } catch (err) {
      setError(err.message || "Couldn't start the preview — has the video been linked and uploaded yet?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {!open ? (
        <button onClick={openPreview} className="hm-btn-outline text-xs">Preview video</button>
      ) : (
        <div className="flex flex-col gap-2">
          {loading && <p className="text-xs text-[var(--color-text-muted)]">Starting preview...</p>}
          {error && <p className="text-xs text-brand-red">{error}</p>}
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video id={`preview-video-${lectureId}`} controls className="w-full max-w-md rounded-lg bg-black" />
          <button onClick={() => setOpen(false)} className="hm-btn-outline self-start text-xs">Close preview</button>
        </div>
      )}
    </div>
  );
}

const ACTIVE_JOB_STATUSES = new Set(["queued", "encoding", "uploading", "linking"]);

function DirectVideoUpload({ lecture, onSaved }) {
  const [file, setFile] = useState(null);
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);

  async function pollOnce() {
    const data = await ceephysicsApi.get(`/admin/lectures/${lecture.id}/video/local-upload/status/`);
    setJob(data.status ? data : null);
    if (data.status && ACTIVE_JOB_STATUSES.has(data.status)) {
      setTimeout(pollOnce, 3000);
    } else if (data.status === "done") {
      await onSaved();
    }
  }

  useEffect(() => {
    pollOnce();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecture.id]);

  async function upload() {
    if (!file) return;
    setStarting(true);
    setError("");
    try {
      await ceephysicsUploadFields(`/admin/lectures/${lecture.id}/video/local-upload/`, "POST", { file });
      setFile(null);
      pollOnce();
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setStarting(false);
    }
  }

  async function retry() {
    setError("");
    try {
      await ceephysicsApi.post(`/admin/lectures/${lecture.id}/video/local-upload/retry/`, {});
      pollOnce();
    } catch (err) {
      setError(err.message || "Couldn't retry.");
    }
  }

  const active = job && ACTIVE_JOB_STATUSES.has(job.status);

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-[var(--color-surface-muted)] p-3">
      <p className="text-xs font-semibold text-[var(--color-text)]">Upload a recorded lecture video</p>
      <p className="text-[11px] text-[var(--color-text-muted)]">
        Select the file and it will be encoded into HLS (360p–1080p) and uploaded to Cloudflare R2 automatically --
        no Terminal needed. Requires the external pipeline drive to be connected on this Mac.
      </p>
      {!active && (
        <div className="flex items-center gap-2">
          <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="flex-1 text-xs" />
          <button onClick={upload} disabled={!file || starting} className="hm-btn-primary flex-none text-xs">
            {starting ? "Starting..." : "Upload & process"}
          </button>
        </div>
      )}
      {job && (
        <div className={`rounded-lg px-3 py-2 text-xs ${job.status === "failed" ? "bg-brand-red/10 text-brand-red" : job.status === "done" ? "bg-brand-green-light text-brand-green" : "bg-white text-[var(--color-text-muted)]"}`}>
          <p className="font-semibold capitalize">{job.status}</p>
          <p>{job.error_message || job.progress_message}</p>
          {job.status === "failed" && (
            <button onClick={retry} className="mt-1 hm-btn-outline text-[11px]">Retry</button>
          )}
        </div>
      )}
      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}

function AdvancedPipelineImport({ lecture, onSaved }) {
  const [lectureName, setLectureName] = useState("");
  const [encodeFile, setEncodeFile] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function readJsonFile(f) {
    return new Promise((resolve, reject) => {
      if (!f) { resolve(null); return; }
      const reader = new FileReader();
      reader.onload = () => {
        try { resolve(JSON.parse(reader.result)); } catch { reject(new Error(`"${f.name}" is not valid JSON.`)); }
      };
      reader.onerror = () => reject(new Error(`Couldn't read "${f.name}".`));
      reader.readAsText(f);
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const encode_log = await readJsonFile(encodeFile);
      const upload_log = await readJsonFile(uploadFile);
      if (!encode_log) throw new Error("The encode log is required.");
      await ceephysicsApi.post("/admin/lectures/import-pipeline-video/", {
        chapter_id: lecture.chapter, lecture_name: lectureName, title: lecture.title, encode_log, upload_log,
      });
      setLectureName("");
      setEncodeFile(null);
      setUploadFile(null);
      await onSaved();
    } catch (err) {
      setError(err.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 rounded-lg border border-dashed border-[var(--color-border)] p-3">
      <p className="text-[11px] text-[var(--color-text-muted)]">
        Recovery/compatibility only -- if you already ran encode_lecture.py/upload_lecture.py manually, paste their
        two log files here instead of re-uploading the video.
      </p>
      <input required value={lectureName} onChange={(e) => setLectureName(e.target.value)} placeholder="lecture_name (matches the pipeline's folder/log name)" className="hm-input text-xs" />
      <label className="text-[11px] text-[var(--color-text-muted)]">
        Encode log — required
        <input required type="file" accept="application/json" onChange={(e) => setEncodeFile(e.target.files?.[0] || null)} className="mt-1 block text-xs" />
      </label>
      <label className="text-[11px] text-[var(--color-text-muted)]">
        Upload log — optional
        <input type="file" accept="application/json" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="mt-1 block text-xs" />
      </label>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={busy} className="hm-btn-outline self-start text-xs">{busy ? "Linking..." : "Link video"}</button>
    </form>
  );
}

function VideoSection({ lecture, onSaved }) {
  const [videoProvider, setVideoProvider] = useState(lecture.video_provider || "r2_hls");
  const [youtubeVideoId, setYoutubeVideoId] = useState(lecture.youtube_video_id || "");
  const [youtubeCheck, setYoutubeCheck] = useState(lecture.youtube_check || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/`, {
        video_provider: videoProvider,
        youtube_video_id: videoProvider === "youtube" ? youtubeVideoId : "",
      });
      if (updated.youtube_check) setYoutubeCheck(updated.youtube_check);
      await onSaved();
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="B. Video Lecture" subtitle={`Status: ${lecture.video_status}`}>
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-semibold text-[var(--color-text-muted)]">Video source</span>
        <select value={videoProvider} onChange={(e) => setVideoProvider(e.target.value)} className="hm-input">
          {VIDEO_PROVIDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      {videoProvider === "youtube" && (
        <>
          <input
            value={youtubeVideoId} onChange={(e) => setYoutubeVideoId(e.target.value)}
            placeholder="YouTube video ID or full URL" className="hm-input"
          />
          {youtubeCheck && youtubeCheck.status === "checked" && (
            <p className={`text-[11px] font-semibold ${youtubeCheck.eligible ? "text-brand-green" : "text-brand-red"}`}>
              {youtubeCheck.eligible ? "✓ Verified embeddable" : "✗ Not embeddable/public — publishing is blocked"}
            </p>
          )}
          {youtubeCheck && youtubeCheck.status === "not_configured" && (
            <p className="text-[11px] font-semibold text-brand-red">⚠ YouTube verification is not configured on this server yet.</p>
          )}
        </>
      )}
      {videoProvider === "r2_hls" && (
        <>
          <div className="flex flex-wrap gap-4 text-xs text-[var(--color-text-muted)]">
            <span>Duration: {lecture.video_duration_seconds ? `${Math.round(lecture.video_duration_seconds / 60)} min` : "—"}</span>
            <span>Renditions: {(lecture.video_available_renditions || []).join(", ") || "—"}</span>
          </div>
          <DirectVideoUpload lecture={lecture} onSaved={onSaved} />
        </>
      )}
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>
      {videoProvider === "r2_hls" && lecture.video_status === "Uploaded to R2 and verified" && <VideoPreviewPlayer lectureId={lecture.id} />}
      {videoProvider === "r2_hls" && (
        <div>
          <button type="button" onClick={() => setShowAdvanced((v) => !v)} className="text-[11px] text-[var(--color-text-muted)] hover:text-brand-blue">
            {showAdvanced ? "▾" : "▸"} Advanced: paste pipeline log files manually
          </button>
          {showAdvanced && <AdvancedPipelineImport lecture={lecture} onSaved={onSaved} />}
        </div>
      )}
    </Section>
  );
}

function NoteRow({ lecture, note, onChanged, onPreview, previewUrl }) {
  const [replacing, setReplacing] = useState(false);

  async function rename(title) {
    await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/notes/${note.id}/`, { title });
    await onChanged();
  }

  async function promote() {
    await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/notes/${note.id}/`, { is_main: "true" });
    await onChanged();
  }

  async function removeNote() {
    await ceephysicsApi.del(`/admin/lectures/${lecture.id}/notes/${note.id}/`);
    await onChanged();
  }

  async function replaceFile(file) {
    if (!file) return;
    setReplacing(true);
    try {
      await ceephysicsUploadFields(`/admin/lectures/${lecture.id}/notes/`, "POST", { file, title: note.title, is_main: String(note.is_main) });
      await ceephysicsApi.del(`/admin/lectures/${lecture.id}/notes/${note.id}/`);
      await onChanged();
    } finally {
      setReplacing(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface-muted)] px-2 py-1.5">
      <div className="flex min-w-0 items-center gap-2">
        <span className={`flex-none rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${note.is_main ? "bg-brand-blue/10 text-brand-blue" : "bg-white text-[var(--color-text-muted)]"}`}>
          {note.is_main ? "Main" : "Supplementary"}
        </span>
        <EditableName value={note.title || note.original_filename} onSave={rename} textClassName="text-xs text-[var(--color-text)]" inputClassName="hm-input py-0.5 text-xs" />
      </div>
      <div className="flex flex-none items-center gap-2 text-xs">
        {previewUrl ? (
          <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="text-brand-blue underline">Open</a>
        ) : (
          <button onClick={onPreview} className="font-semibold text-brand-blue">Preview</button>
        )}
        {!note.is_main && <button onClick={promote} className="font-semibold text-[var(--color-text-muted)]">Make main</button>}
        <label className="cursor-pointer font-semibold text-[var(--color-text-muted)]">
          {replacing ? "Replacing..." : "Replace"}
          <input type="file" accept="application/pdf" disabled={replacing} onChange={(e) => replaceFile(e.target.files?.[0])} className="hidden" />
        </label>
        <button onClick={removeNote} className="font-semibold text-brand-red">Remove</button>
      </div>
    </div>
  );
}

function NotesSection({ lecture, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [previewUrls, setPreviewUrls] = useState({});

  async function uploadNote(file) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const isMain = !(lecture.notes || []).length;
      await ceephysicsUploadFields(`/admin/lectures/${lecture.id}/notes/`, "POST", { file, is_main: String(isMain) });
      await onChanged();
    } catch (err) {
      setError(err.message || "Note upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function previewNote(noteId) {
    const data = await ceephysicsApi.get(`/admin/lectures/${lecture.id}/notes/${noteId}/preview/`);
    setPreviewUrls((prev) => ({ ...prev, [noteId]: data.url }));
  }

  return (
    <Section title="C. PDF Notes" subtitle="Multiple allowed, one marked Main">
      {(lecture.notes || []).map((note) => (
        <NoteRow
          key={note.id} lecture={lecture} note={note} onChanged={onChanged}
          onPreview={() => previewNote(note.id)} previewUrl={previewUrls[note.id]}
        />
      ))}
      {(lecture.notes || []).length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">No PDF notes yet.</p>}
      <input type="file" accept="application/pdf" disabled={busy} onChange={(e) => uploadNote(e.target.files?.[0])} className="text-xs" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
    </Section>
  );
}

function NewQuestionForm({ lecture, onCreated }) {
  const [open, setOpen] = useState(false);
  const [qbankChapters, setQbankChapters] = useState([]);
  const [qbankChapterId, setQbankChapterId] = useState("");
  const [text, setText] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && qbankChapters.length === 0) {
      ceephysicsApi.get("/admin/qbank/chapters/").then(setQbankChapters);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!text.trim() || !qbankChapterId || options.some((o) => !o.trim())) return;
    setSubmitting(true);
    setError("");
    try {
      const question = await ceephysicsApi.post("/admin/qbank/questions/", {
        text: text.trim(),
        chapter: Number(qbankChapterId),
        unified_chapter: lecture.chapter,
        options: options.map((o, i) => ({ text: o.trim(), is_correct: i === correctIndex, order: i })),
      });
      setText("");
      setOptions(["", "", "", ""]);
      setCorrectIndex(0);
      setOpen(false);
      await onCreated(question);
    } catch (err) {
      setError(err.message || "Couldn't create this question.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="hm-btn-outline self-start text-xs">+ Create new MCQ</button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 rounded-lg border border-dashed border-[var(--color-border)] p-3">
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-semibold text-[var(--color-text-muted)]">QBank chapter (where this question lives)</span>
        <select required value={qbankChapterId} onChange={(e) => setQbankChapterId(e.target.value)} className="hm-input">
          <option value="">— Select —</option>
          {qbankChapters.map((c) => <option key={c.id} value={c.id}>{c.subject_name} / {c.name}</option>)}
        </select>
      </label>
      <textarea required value={text} onChange={(e) => setText(e.target.value)} placeholder="Question stem" rows={2} className="hm-input text-xs" />
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            type="radio" name="correct" checked={correctIndex === i}
            onChange={() => setCorrectIndex(i)} aria-label={`Option ${i + 1} is correct`}
          />
          <input
            required value={o}
            onChange={(e) => setOptions((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))}
            placeholder={`Option ${i + 1}`} className="hm-input flex-1 text-xs"
          />
        </div>
      ))}
      <p className="text-[11px] text-[var(--color-text-muted)]">
        Created as draft, tagged to this lecture&apos;s chapter and assigned here immediately -- add a full
        structured explanation afterward via Explanation Builder.
      </p>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">{submitting ? "Creating..." : "Create & assign"}</button>
        <button type="button" onClick={() => setOpen(false)} className="hm-btn-outline text-xs">Cancel</button>
      </div>
    </form>
  );
}

function QuestionsSection({ lecture, onChanged }) {
  const [assigned, setAssigned] = useState([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");

  function loadAssigned() {
    ceephysicsApi.get(`/admin/lectures/${lecture.id}/questions/`).then(setAssigned);
  }

  useEffect(() => {
    loadAssigned();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecture.id]);

  async function runSearch(e) {
    e.preventDefault();
    if (!search.trim()) return;
    const data = await ceephysicsApi.get(`/admin/qbank/questions/?search=${encodeURIComponent(search)}`);
    setResults(data);
  }

  async function assign(questionId) {
    setError("");
    try {
      const data = await ceephysicsApi.post(`/admin/lectures/${lecture.id}/questions/`, { question_id: questionId });
      setAssigned(data);
      await onChanged();
    } catch (err) {
      setError(err.message || "Couldn't assign this question.");
    }
  }

  async function remove(membershipId) {
    await ceephysicsApi.del(`/admin/lectures/${lecture.id}/questions/${membershipId}/`);
    loadAssigned();
    await onChanged();
  }

  async function reorder(membershipId, direction) {
    const index = assigned.findIndex((m) => m.id === membershipId);
    const target = index + direction;
    if (target < 0 || target >= assigned.length) return;
    const next = [...assigned];
    [next[index], next[target]] = [next[target], next[index]];
    setAssigned(next);
    try {
      const data = await ceephysicsApi.post(`/admin/lectures/${lecture.id}/questions/reorder/`, {
        membership_ids: next.map((m) => m.id),
      });
      setAssigned(data);
    } catch {
      loadAssigned(); // out of sync -- reload the real order
    }
  }

  return (
    <Section title="D. Lecture-wise MCQs" subtitle="Pointers into QBank — never copies">
      <div className="flex items-center justify-between">
        <span />
        <Link
          href={`/ceephysics/bulk-import?destination=lecture&container_id=${lecture.id}&label=${encodeURIComponent(lecture.title)}`}
          className="hm-btn-outline text-xs"
        >
          Bulk import (CSV/DOCX/ZIP)
        </Link>
      </div>
      {assigned.map((m, i) => (
        <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface-muted)] px-2 py-1.5">
          <span className="text-xs text-[var(--color-text)]">#{m.question_id} — {m.question_text}</span>
          <span className="flex items-center gap-2">
            <Link href={`/ceephysics/explanation/${m.question_id}`} className="text-xs font-semibold text-brand-blue">Explanation →</Link>
            <button onClick={() => reorder(m.id, -1)} disabled={i === 0} className={`px-1 text-xs ${i === 0 ? "opacity-25" : "text-[var(--color-text-muted)] hover:text-brand-blue"}`}>▲</button>
            <button onClick={() => reorder(m.id, 1)} disabled={i === assigned.length - 1} className={`px-1 text-xs ${i === assigned.length - 1 ? "opacity-25" : "text-[var(--color-text-muted)] hover:text-brand-blue"}`}>▼</button>
            <button onClick={() => remove(m.id)} className="text-xs font-semibold text-brand-red">Remove</button>
          </span>
        </div>
      ))}
      {assigned.length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">No MCQs assigned yet.</p>}

      <NewQuestionForm lecture={lecture} onCreated={async (q) => { await assign(q.id); }} />

      <form onSubmit={runSearch} className="flex gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search QBank questions to assign..." className="hm-input flex-1 text-xs" />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      {results.length > 0 && (
        <div className="flex flex-col gap-1">
          {results.map((q) => (
            <div key={q.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2 py-1.5">
              <span className="text-xs text-[var(--color-text)]">#{q.id} ({q.subject_name} / {q.chapter_name}) — {q.text.slice(0, 80)}</span>
              <button onClick={() => assign(q.id)} className="text-xs font-semibold text-brand-blue">Assign</button>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function AcademicResourcesSection({ lecture }) {
  return (
    <Section title="E. Academic Resources" subtitle="Diagrams/graphs/formula sheets attached to this lecture's MCQs">
      <p className="text-xs text-[var(--color-text-muted)]">
        Scientific diagrams, mathematical graphs and structured explanations live on each MCQ above, via the
        Academic Content Studio&apos;s Explanation Builder — open a question from section D to edit them. A
        standalone, reusable academic media library (shared PDFs/diagrams/graphs across lectures) is planned as a
        follow-up (AAM-10), not yet built.
      </p>
    </Section>
  );
}

function SettingsSection({ lecture, plans, onSaved, onPlansChanged }) {
  const [status, setStatus] = useState(lecture.status);
  const [scheduledPublishAt, setScheduledPublishAt] = useState(toDatetimeLocalValue(lecture.scheduled_publish_at));
  const [isFreePreview, setIsFreePreview] = useState(lecture.is_free_preview);
  const [isArchived, setIsArchived] = useState(lecture.is_archived);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [planBusy, setPlanBusy] = useState(null);

  async function save() {
    setSaving(true);
    setError("");
    try {
      await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/`, {
        status, is_free_preview: isFreePreview, is_archived: isArchived,
        scheduled_publish_at: status === "scheduled" ? scheduledPublishAt : null,
      });
      await onSaved();
    } catch (err) {
      setError(err.message || "Couldn't save — this usually means the video isn't ready to publish yet.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadThumbnail(file) {
    if (!file) return;
    setSaving(true);
    try {
      await ceephysicsUploadFields(`/admin/lectures/${lecture.id}/thumbnail/`, "POST", { thumbnail: file });
      await onSaved();
    } catch (err) {
      setError(err.message || "Thumbnail upload failed.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePlan(plan) {
    setPlanBusy(plan.id);
    const has = (plan.scope_lectures || []).includes(lecture.id);
    const nextScope = has
      ? plan.scope_lectures.filter((id) => id !== lecture.id)
      : [...(plan.scope_lectures || []), lecture.id];
    try {
      await ceephysicsApi.patch(`/admin/plans/${plan.id}/`, { scope_lectures: nextScope });
      await onPlansChanged();
    } finally {
      setPlanBusy(null);
    }
  }

  return (
    <Section title="F. Settings &amp; Publication">
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-semibold text-[var(--color-text-muted)]">Status</span>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="hm-input w-auto">
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      {status === "scheduled" && (
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Scheduled publish date/time</span>
          <input type="datetime-local" value={scheduledPublishAt} onChange={(e) => setScheduledPublishAt(e.target.value)} className="hm-input w-auto" />
        </label>
      )}
      <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-muted)]">
        <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
        Free preview (watchable without a subscription)
      </label>
      <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-muted)]">
        <input type="checkbox" checked={isArchived} onChange={(e) => setIsArchived(e.target.checked)} />
        Archived (hidden everywhere, kept for records)
      </label>
      <div>
        <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Thumbnail</p>
        <input type="file" accept="image/*" onChange={(e) => uploadThumbnail(e.target.files?.[0])} className="text-xs" />
      </div>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>

      <div className="border-t border-[var(--color-border)] pt-3">
        <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Course assignment</p>
        <p className="mb-2 text-[11px] text-[var(--color-text-muted)]">
          Which paid package(s) include this lecture — shared recordings, never duplicated.
        </p>
        <div className="flex flex-wrap gap-2">
          {plans.map((plan) => {
            const included = (plan.scope_lectures || []).includes(lecture.id);
            return (
              <button
                key={plan.id}
                onClick={() => togglePlan(plan)}
                disabled={planBusy === plan.id}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  included ? "bg-brand-blue text-white" : "border border-[var(--color-border)] text-[var(--color-text-muted)]"
                }`}
              >
                {included ? "✓ " : "+ "}{plan.name}
              </button>
            );
          })}
        </div>
        <Link href="/ceephysics/plans" className="mt-2 inline-block text-xs text-brand-blue underline">Manage packages in full →</Link>
      </div>
    </Section>
  );
}

function StudentPreviewSection({ lecture, assignedCount }) {
  return (
    <Section title="G. Student Preview">
      <div className="flex gap-3">
        {lecture.thumbnail ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={lecture.thumbnail} alt="" className="h-20 w-32 flex-none rounded-lg border border-[var(--color-border)] object-cover" />
        ) : (
          <div className="flex h-20 w-32 flex-none items-center justify-center rounded-lg bg-[var(--color-surface-muted)] text-[10px] text-[var(--color-text-muted)]">No thumbnail</div>
        )}
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-[var(--color-text)]">{lecture.title}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{lecture.description || "No description yet."}</p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {lecture.is_free_preview ? "Free preview" : "Requires an active package"} ·{" "}
            {(lecture.notes || []).length} note(s) · {assignedCount} MCQ(s) ·{" "}
            {lecture.status === "published" ? "Published" : `Not yet visible to students (${lecture.status})`}
          </p>
        </div>
      </div>
    </Section>
  );
}

function LectureBuilderContent() {
  const { lectureId } = useParams();
  const router = useRouter();
  const [lecture, setLecture] = useState(null);
  const [plans, setPlans] = useState([]);
  const [assignedCount, setAssignedCount] = useState(0);
  const [error, setError] = useState("");

  async function load() {
    try {
      const [lec, planList, questions] = await Promise.all([
        ceephysicsApi.get(`/admin/lectures/${lectureId}/`),
        ceephysicsApi.get("/admin/plans/"),
        ceephysicsApi.get(`/admin/lectures/${lectureId}/questions/`),
      ]);
      setLecture(lec);
      setPlans(planList);
      setAssignedCount(questions.length);
    } catch (err) {
      setError(err.message || "Couldn't load this lecture.");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lectureId]);

  if (error) {
    return (
      <div className="p-6">
        <p className="text-sm text-brand-red">{error}</p>
      </div>
    );
  }
  if (!lecture) return <div className="p-6"><p className="text-sm text-[var(--color-text-muted)]">Loading…</p></div>;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <button onClick={() => router.push(`/ceephysics/lectures?chapter=${lecture.chapter}`)} className="text-sm text-brand-blue">← Back</button>
        <h1 className="text-lg font-bold text-[var(--color-text)]">{lecture.title}</h1>
      </div>
      <BasicInfoSection lecture={lecture} onSaved={load} />
      <VideoSection lecture={lecture} onSaved={load} />
      <NotesSection lecture={lecture} onChanged={load} />
      <QuestionsSection lecture={lecture} onChanged={load} />
      <AcademicResourcesSection lecture={lecture} />
      <SettingsSection lecture={lecture} plans={plans} onSaved={load} onPlansChanged={load} />
      <StudentPreviewSection lecture={lecture} assignedCount={assignedCount} />
    </div>
  );
}

export default function CeePhysicsLectureBuilderPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <LectureBuilderContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
