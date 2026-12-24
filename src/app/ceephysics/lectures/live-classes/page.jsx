"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import { extractYoutubeVideoId } from "@/lib/youtubeVideoId";

const STATUS_OPTIONS = ["scheduled", "ongoing", "completed", "cancelled"];

// Shared identically by Complete Physics and Crash Course -- a fully
// independent schedule from Grade-XII's own (see
// /ceephysics/grade12/live-classes), added 2026-12-24. Grade-XII-only
// students are excluded by the backend entitlement check, never this
// admin UI. Dates are entered/displayed in the browser's local time;
// the owner administers in Asia/Kathmandu.

function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function LiveClassForm({ onCreated }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [facultyName, setFacultyName] = useState("Manoj Singh (P-MS)");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [zoomUrl, setZoomUrl] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/lectures/live-classes/", {
        title, description, faculty_name: facultyName,
        start_at: new Date(startAt).toISOString(), end_at: new Date(endAt).toISOString(),
        zoom_join_url: zoomUrl,
      });
      setTitle(""); setDescription(""); setStartAt(""); setEndAt(""); setZoomUrl("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't schedule this class.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Schedule a live class</p>
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="hm-input" />
      <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" rows={2} className="hm-input" />
      <input value={facultyName} onChange={(e) => setFacultyName(e.target.value)} placeholder="Faculty" className="hm-input" />
      <div className="flex flex-wrap gap-2">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Start</label>
          <input required type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="hm-input" />
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">End</label>
          <input required type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="hm-input" />
        </div>
      </div>
      <input value={zoomUrl} onChange={(e) => setZoomUrl(e.target.value)} placeholder="Zoom join URL" className="hm-input" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Scheduling..." : "Schedule class"}
      </button>
    </form>
  );
}

function LiveClassRow({ liveClass, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [startAt, setStartAt] = useState(toDatetimeLocalValue(liveClass.start_at));
  const [endAt, setEndAt] = useState(toDatetimeLocalValue(liveClass.end_at));
  const [zoomUrl, setZoomUrl] = useState(liveClass.zoom_join_url || "");
  const [recordingId, setRecordingId] = useState(liveClass.recording_youtube_video_id || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function setStatus(status) {
    await ceephysicsApi.patch(`/admin/lectures/live-classes/${liveClass.id}/`, { status });
    onChanged();
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      await ceephysicsApi.patch(`/admin/lectures/live-classes/${liveClass.id}/`, {
        start_at: new Date(startAt).toISOString(), end_at: new Date(endAt).toISOString(),
        zoom_join_url: zoomUrl, recording_youtube_video_id: extractYoutubeVideoId(recordingId),
      });
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this live class?")) return;
    await ceephysicsApi.del(`/admin/lectures/live-classes/${liveClass.id}/`);
    onChanged();
  }

  const statusColor = {
    scheduled: "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]",
    ongoing: "bg-brand-green-light text-brand-green",
    completed: "bg-brand-blue/10 text-brand-blue",
    cancelled: "bg-brand-red-light text-brand-red",
  }[liveClass.status];

  return (
    <div className="hm-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{liveClass.title}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {liveClass.faculty_name} · {new Date(liveClass.start_at).toLocaleString()} – {new Date(liveClass.end_at).toLocaleString()}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${statusColor}`}>{liveClass.status}</span>
      </div>

      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <button onClick={() => setEditing((v) => !v)} className="hm-btn-outline">{editing ? "Close" : "Edit"}</button>
        {liveClass.status === "scheduled" && <button onClick={() => setStatus("ongoing")} className="hm-btn-outline">Mark ongoing</button>}
        {liveClass.status !== "completed" && liveClass.status !== "cancelled" && (
          <button onClick={() => setStatus("completed")} className="hm-btn-outline">Mark completed</button>
        )}
        {liveClass.status !== "cancelled" && liveClass.status !== "completed" && (
          <button onClick={() => setStatus("cancelled")} className="font-semibold text-brand-red">Cancel</button>
        )}
        <button onClick={remove} className="font-semibold text-brand-red">Delete</button>
      </div>

      {editing && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[var(--color-border)] pt-3">
          <div className="flex flex-wrap gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Start</label>
              <input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="hm-input" />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">End</label>
              <input type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="hm-input" />
            </div>
          </div>
          <input value={zoomUrl} onChange={(e) => setZoomUrl(e.target.value)} placeholder="Zoom join URL" className="hm-input" />
          <input value={recordingId} onChange={(e) => setRecordingId(e.target.value)} placeholder="Recording YouTube video ID (optional, after the class completes)" className="hm-input" />
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>
        </div>
      )}
    </div>
  );
}

function LectureLiveClassesContent() {
  const [liveClasses, setLiveClasses] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    ceephysicsApi.get(`/admin/lectures/live-classes/${statusFilter ? `?status=${statusFilter}` : ""}`).then(setLiveClasses).finally(() => setLoading(false));
  }

  useEffect(load, [statusFilter]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/lectures" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Lecture & Course Management</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Lecture Live Classes</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        Shared by Complete Physics and Crash Course students. Grade-XII-only students never see these -- schedule their classes from Grade-XII Physics → Live Classes instead.
      </p>
      <LiveClassForm onCreated={load} />
      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="hm-input w-auto self-start">
        <option value="">All statuses</option>
        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : liveClasses.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No live classes scheduled yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {liveClasses.map((lc) => <LiveClassRow key={lc.id} liveClass={lc} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsLectureLiveClassesPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <LectureLiveClassesContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
