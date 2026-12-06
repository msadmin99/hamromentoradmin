"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

const STATUS_OPTIONS = ["draft", "scheduled", "published"];

function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// v2.1 continuation: the optional UC-01 Topic -> Subtopic level, nested
// under the chapter it belongs to. Purely additive academic
// organization -- a chapter with no topics still works exactly as
// before (see TopicAdminListView's own docstring, backend/api/
// admin_content_views.py).
function SubtopicsManager({ topicId }) {
  const [subtopics, setSubtopics] = useState([]);
  const [name, setName] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  function load() {
    ceephysicsApi.get(`/admin/content-subtopics/?topic=${topicId}`).then((data) => { setSubtopics(data); setLoaded(true); });
  }

  useEffect(load, [topicId]);

  async function create(e) {
    e.preventDefault();
    setError("");
    try {
      await ceephysicsApi.post("/admin/content-subtopics/", { topic: topicId, name, is_active: true });
      setName("");
      load();
    } catch (err) {
      setError(err.message || "Couldn't create the subtopic.");
    }
  }

  async function toggleActive(subtopic) {
    await ceephysicsApi.patch(`/admin/content-subtopics/${subtopic.id}/`, { is_active: !subtopic.is_active });
    load();
  }

  async function remove(subtopic) {
    if (!confirm(`Delete subtopic "${subtopic.name}"?`)) return;
    await ceephysicsApi.del(`/admin/content-subtopics/${subtopic.id}/`);
    load();
  }

  if (!loaded) return <p className="text-xs text-[var(--color-text-muted)]">Loading subtopics...</p>;

  return (
    <div className="ml-4 flex flex-col gap-1 border-l border-[var(--color-border)] pl-3">
      {subtopics.map((s) => (
        <div key={s.id} className="flex items-center justify-between gap-2 py-0.5 text-xs">
          <span className={s.is_active ? "text-[var(--color-text)]" : "text-[var(--color-text-muted)] line-through"}>{s.name}</span>
          <div className="flex items-center gap-2">
            <button onClick={() => toggleActive(s)} className="font-semibold text-[var(--color-text-muted)]">{s.is_active ? "Hide" : "Show"}</button>
            <button onClick={() => remove(s)} className="font-semibold text-brand-red">Delete</button>
          </div>
        </div>
      ))}
      <form onSubmit={create} className="mt-1 flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New subtopic" className="hm-input flex-1 text-xs" />
        <button type="submit" className="hm-btn-outline text-xs">Add</button>
      </form>
      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}

function TopicsManager({ chapterId }) {
  const [expanded, setExpanded] = useState(false);
  const [topics, setTopics] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [openTopicId, setOpenTopicId] = useState(null);
  const [error, setError] = useState("");

  function load() {
    ceephysicsApi.get(`/admin/content-topics/?chapter=${chapterId}`).then((data) => { setTopics(data); setLoaded(true); });
  }

  function toggle() {
    setExpanded((v) => !v);
    if (!loaded) load();
  }

  async function create(e) {
    e.preventDefault();
    setError("");
    try {
      await ceephysicsApi.post("/admin/content-topics/", { chapter: chapterId, name, is_active: true });
      setName("");
      load();
    } catch (err) {
      setError(err.message || "Couldn't create the topic.");
    }
  }

  async function toggleActive(topic) {
    await ceephysicsApi.patch(`/admin/content-topics/${topic.id}/`, { is_active: !topic.is_active });
    load();
  }

  async function remove(topic) {
    if (!confirm(`Delete topic "${topic.name}" (and any subtopics under it)?`)) return;
    await ceephysicsApi.del(`/admin/content-topics/${topic.id}/`);
    load();
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">Topics (optional)</p>
          <p className="text-xs text-[var(--color-text-muted)]">Finer-grained organization under this chapter -- never required.</p>
        </div>
        <button onClick={toggle} className="hm-btn-outline text-xs">{expanded ? "Close" : "Manage"}</button>
      </div>
      {expanded && (
        <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
          {loaded && topics.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">No topics yet.</p>}
          {topics.map((t) => (
            <div key={t.id} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setOpenTopicId(openTopicId === t.id ? null : t.id)} className="text-left text-sm font-medium text-[var(--color-text)]">
                  {openTopicId === t.id ? "▾" : "▸"} {t.name}
                </button>
                <div className="flex items-center gap-2 text-xs">
                  <button onClick={() => toggleActive(t)} className="font-semibold text-[var(--color-text-muted)]">{t.is_active ? "Hide" : "Show"}</button>
                  <button onClick={() => remove(t)} className="font-semibold text-brand-red">Delete</button>
                </div>
              </div>
              {openTopicId === t.id && <SubtopicsManager topicId={t.id} />}
            </div>
          ))}
          <form onSubmit={create} className="mt-1 flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New topic" className="hm-input flex-1 text-xs" />
            <button type="submit" className="hm-btn-outline text-xs">Add</button>
          </form>
          {error && <p className="text-xs text-brand-red">{error}</p>}
        </div>
      )}
    </div>
  );
}

// v2.1 continuation (YouTube Data API v3): create brand-new lectures
// directly from a pasted video or playlist URL, with real title/
// thumbnail/duration/channel metadata fetched automatically -- a
// YouTube-first counterpart to LectureForm's manual "title only" path
// above. New lectures always land as drafts (review before publish).
function YoutubeImportForm({ chapterId, onImported }) {
  const [mode, setMode] = useState("video");
  const [url, setUrl] = useState("");
  const [batch, setBatch] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleParse(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const path = mode === "video" ? "/admin/lectures/youtube-video-import/parse/" : "/admin/lectures/youtube-playlist-import/parse/";
      const data = await ceephysicsApi.post(path, { url });
      setBatch({ ...data, mode });
      setSelected(new Set(data.rows.filter((r) => r.valid).map((r) => r.row_number)));
    } catch (err) {
      setError(err.message || "Couldn't fetch this from YouTube.");
    } finally {
      setBusy(false);
    }
  }

  function toggleRow(rowNumber) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber); else next.add(rowNumber);
      return next;
    });
  }

  async function handleConfirm() {
    setBusy(true);
    setError("");
    try {
      const path = batch.mode === "video"
        ? `/admin/lectures/youtube-video-import/${batch.id}/confirm/`
        : `/admin/lectures/youtube-playlist-import/${batch.id}/confirm/`;
      await ceephysicsApi.post(path, { chapter_id: chapterId, row_numbers: Array.from(selected) });
      setBatch(null);
      setUrl("");
      onImported();
    } catch (err) {
      setError(err.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Import from YouTube</p>
      {!batch && (
        <form onSubmit={handleParse} className="flex flex-col gap-2">
          <div className="flex gap-3 text-xs">
            <label className="flex items-center gap-1"><input type="radio" checked={mode === "video"} onChange={() => setMode("video")} /> Single video</label>
            <label className="flex items-center gap-1"><input type="radio" checked={mode === "playlist"} onChange={() => setMode("playlist")} /> Playlist</label>
          </div>
          <input
            required value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder={mode === "video" ? "YouTube video URL or ID" : "YouTube playlist URL or ID"}
            className="hm-input"
          />
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button type="submit" disabled={busy} className="hm-btn-primary self-start text-xs">
            {busy ? "Fetching..." : "Fetch from YouTube"}
          </button>
        </form>
      )}
      {batch && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-[var(--color-text-muted)]">
            {batch.valid_count} valid, {batch.invalid_count} invalid -- new lectures land as drafts (review before publishing).
          </p>
          {batch.rows.map((row) => (
            <div key={row.row_number} className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 ${row.valid ? "bg-[var(--color-surface-muted)]" : "bg-brand-red-light"}`}>
              <label className="flex flex-1 items-center gap-2 text-xs">
                <input type="checkbox" disabled={!row.valid} checked={selected.has(row.row_number)} onChange={() => toggleRow(row.row_number)} />
                {row.raw.thumbnail_url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={row.raw.thumbnail_url} alt="" className="h-9 w-16 flex-none rounded object-cover" />
                )}
                <span className="text-[var(--color-text)]">
                  {row.raw.title || row.raw.url}
                  {row.raw.channel_title && <span className="text-[var(--color-text-muted)]"> — {row.raw.channel_title}</span>}
                </span>
              </label>
              {!row.valid && <span className="max-w-[40%] text-[10px] text-brand-red">{row.errors[0]}</span>}
            </div>
          ))}
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <div className="flex gap-2">
            <button onClick={handleConfirm} disabled={busy || selected.size === 0} className="hm-btn-primary text-xs">
              {busy ? "Importing..." : `Create ${selected.size} lecture(s)`}
            </button>
            <button onClick={() => setBatch(null)} className="hm-btn-outline text-xs">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

// CP-10A (2026-12-06): the browser-admin counterpart of the offline
// video-pipeline's own `import_pipeline_video` management command --
// the owner pastes the pipeline's own two small JSON log files
// (logs/<name>.json, logs/uploaded/<name>.json, written on their Mac by
// encode_lecture.py/upload_lecture.py) instead of needing SSH/manage.py
// on the production server, which has no mounted pipeline drive.
function readJsonFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) { resolve(null); return; }
    const reader = new FileReader();
    reader.onload = () => {
      try { resolve(JSON.parse(reader.result)); } catch { reject(new Error(`"${file.name}" is not valid JSON.`)); }
    };
    reader.onerror = () => reject(new Error(`Couldn't read "${file.name}".`));
    reader.readAsText(file);
  });
}

function PipelineVideoImportForm({ chapterId, onImported }) {
  const [lectureName, setLectureName] = useState("");
  const [title, setTitle] = useState("");
  const [encodeFile, setEncodeFile] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult("");
    try {
      const encode_log = await readJsonFile(encodeFile);
      const upload_log = await readJsonFile(uploadFile);
      if (!encode_log) throw new Error("The encode log (logs/<name>.json) is required.");
      const lecture = await ceephysicsApi.post("/admin/lectures/import-pipeline-video/", {
        chapter_id: chapterId, lecture_name: lectureName, title: title || undefined, encode_log, upload_log,
      });
      setResult(`Linked to lecture "${lecture.title}" — video status: ${lecture.video_status}.`);
      setLectureName("");
      setTitle("");
      setEncodeFile(null);
      setUploadFile(null);
      onImported();
    } catch (err) {
      setError(err.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-2 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Link an encoded &amp; uploaded video (R2/HLS pipeline)</p>
      <p className="text-xs text-[var(--color-text-muted)]">
        After running encode_lecture.py and upload_lecture.py on your Mac, upload the two log files they wrote
        (logs/&lt;lecture_name&gt;.json is required; logs/uploaded/&lt;lecture_name&gt;.json is optional — add it once the
        upload has finished, to mark the video ready to publish).
      </p>
      <input required value={lectureName} onChange={(e) => setLectureName(e.target.value)} placeholder="lecture_name (matches the pipeline's folder/log name)" className="hm-input text-xs" />
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lecture title (optional — defaults to the lecture_name, humanized)" className="hm-input text-xs" />
      <label className="text-xs text-[var(--color-text-muted)]">
        Encode log (logs/&lt;name&gt;.json) — required
        <input required type="file" accept="application/json" onChange={(e) => setEncodeFile(e.target.files?.[0] || null)} className="mt-1 block text-xs" />
      </label>
      <label className="text-xs text-[var(--color-text-muted)]">
        Upload log (logs/uploaded/&lt;name&gt;.json) — optional, add once uploaded
        <input type="file" accept="application/json" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="mt-1 block text-xs" />
      </label>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      {result && <p className="text-xs text-brand-green">{result}</p>}
      <button type="submit" disabled={busy} className="hm-btn-primary self-start text-xs">{busy ? "Linking..." : "Link video"}</button>
    </form>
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
        video.src = streamUrl; // Safari: native HLS support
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
    <div className="border-t border-[var(--color-border)] pt-3">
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

function LectureForm({ chapterId, onCreated }) {
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/lectures/", { chapter: chapterId, title });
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
      await ceephysicsUploadFields(`/admin/lectures/${lecture.id}/notes/`, "POST", { file, is_main: String(isMain) });
      onChanged();
    } catch (err) {
      setError(err.message || "Note upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function promote(noteId) {
    await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/notes/${noteId}/`, { is_main: "true" });
    onChanged();
  }

  async function removeNote(noteId) {
    await ceephysicsApi.del(`/admin/lectures/${lecture.id}/notes/${noteId}/`);
    onChanged();
  }

  async function previewNote(noteId) {
    const data = await ceephysicsApi.get(`/admin/lectures/${lecture.id}/notes/${noteId}/preview/`);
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
    ceephysicsApi.get(`/admin/lectures/${lecture.id}/questions/`).then(setAssigned);
  }

  useEffect(loadAssigned, [lecture.id]);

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
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't assign this question.");
    }
  }

  async function remove(membershipId) {
    await ceephysicsApi.del(`/admin/lectures/${lecture.id}/questions/${membershipId}/`);
    loadAssigned();
    onChanged();
  }

  return (
    <div className="border-t border-[var(--color-border)] pt-3">
      <div className="mb-1 flex items-center justify-between">
        <p className="text-xs font-semibold text-[var(--color-text)]">MCQs assigned to this lecture — pointers into QBank, never copies</p>
        <Link
          href={`/ceephysics/bulk-import?destination=lecture&container_id=${lecture.id}&label=${encodeURIComponent(lecture.title)}`}
          className="hm-btn-outline text-xs"
        >
          Bulk upload MCQs
        </Link>
      </div>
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
      const updated = await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/`, {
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
      await ceephysicsUploadFields(`/admin/lectures/${lecture.id}/thumbnail/`, "POST", { thumbnail: file });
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

          {videoProvider === "r2_hls" && lecture.video_status === "Uploaded to R2 and verified" && (
            <VideoPreviewPlayer lectureId={lecture.id} />
          )}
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
    ceephysicsApi.get(`/admin/lectures/?chapter=${id}${query}`).then(setLectures).finally(() => setLoading(false));
  }

  useEffect(load, [id, search]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Lectures</h1>
      <TopicsManager chapterId={id} />
      <LectureForm chapterId={id} onCreated={load} />
      <PipelineVideoImportForm chapterId={id} onImported={load} />
      <YoutubeImportForm chapterId={id} onImported={load} />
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

export default function CeePhysicsChapterLecturesPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <ChapterLecturesContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
