"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

// G12-CP04 (section D): reuses the existing per-lecture PDF notes
// system (catalog.LectureNote + admin_content_views.LectureNoteAdminView)
// entirely -- a note's free-sample/publish state is its lecture's own
// is_free_preview/status (LectureNote has no such field of its own),
// shown here read-only with a link to change it where it actually
// lives. This page is just a flat, searchable, cross-lecture view of
// every Grade-XII note, since the Lecture Builder only ever shows one
// lecture's notes at a time.

function NoteRow({ lecture, note, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [error, setError] = useState("");

  async function promote() {
    setBusy(true);
    try {
      await ceephysicsApi.patch(`/admin/lectures/${lecture.id}/notes/${note.id}/`, { is_main: "true" });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't update.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Remove "${note.title}" from "${lecture.title}"?`)) return;
    setBusy(true);
    try {
      await ceephysicsApi.del(`/admin/lectures/${lecture.id}/notes/${note.id}/`);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't remove.");
    } finally {
      setBusy(false);
    }
  }

  async function preview() {
    const data = await ceephysicsApi.get(`/admin/lectures/${lecture.id}/notes/${note.id}/preview/`);
    setPreviewUrl(data.url);
  }

  async function replace(file) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await ceephysicsUploadFields(`/admin/lectures/${lecture.id}/notes/`, "POST", { file, title: note.title, is_main: String(note.is_main) });
      await ceephysicsApi.del(`/admin/lectures/${lecture.id}/notes/${note.id}/`);
      onChanged();
    } catch (err) {
      setError(err.message || "Replacement failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card flex flex-wrap items-center justify-between gap-2 p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">{note.title}</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          {lecture.title} ({lecture.subject_name} › {lecture.chapter_name}) ·{" "}
          {lecture.is_free_preview ? "Free sample (via lecture)" : "Premium (via lecture)"} ·{" "}
          {lecture.status === "published" ? "Published" : "Unpublished"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${note.is_main ? "bg-brand-blue/10 text-brand-blue" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
          {note.is_main ? "Main" : "Supplementary"}
        </span>
        {previewUrl ? (
          <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-blue underline">Open</a>
        ) : (
          <button onClick={preview} disabled={busy} className="font-semibold text-brand-blue">Preview</button>
        )}
        {!note.is_main && <button onClick={promote} disabled={busy} className="font-semibold text-[var(--color-text-muted)]">Make main</button>}
        <label className="font-semibold text-[var(--color-text-muted)]">
          Replace
          <input type="file" accept="application/pdf" className="hidden" disabled={busy} onChange={(e) => replace(e.target.files?.[0])} />
        </label>
        <button onClick={remove} disabled={busy} className="font-semibold text-brand-red">Remove</button>
        <Link href={`/ceephysics/content/chapters/${lecture.chapter}`} className="text-brand-blue">Open lecture →</Link>
      </div>
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
    </div>
  );
}

function GradeXiiNotesContent() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    ceephysicsApi.get("/admin/lectures/?grade_classification=xii").then((lectures) => {
      const flat = [];
      for (const lecture of lectures) {
        for (const note of lecture.notes || []) flat.push({ lecture, note });
      }
      setRows(flat);
    }).finally(() => setLoading(false));
  }

  useEffect(load, []);

  const filtered = rows.filter(({ lecture, note }) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return note.title.toLowerCase().includes(q) || lecture.title.toLowerCase().includes(q);
  });

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Grade-XII Physics</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII Physics Notes</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        Every PDF note across every Grade-XII lecture, in one searchable list -- upload/preview/
        replace/remove here, or open the lecture to add a new note or change its own free-sample/
        publish state (notes inherit that from their lecture).
      </p>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by note or lecture title..." className="hm-input" />

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{search ? "No notes match." : "No Grade-XII notes uploaded yet."}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map(({ lecture, note }) => (
            <NoteRow key={`${lecture.id}-${note.id}`} lecture={lecture} note={note} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsGrade12NotesPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <GradeXiiNotesContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
