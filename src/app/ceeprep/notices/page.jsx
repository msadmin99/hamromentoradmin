"use client";

import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi } from "@/lib/ceeprepApi";

function NoticeForm({ onCreated }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      // JSON body -- always explicit about is_active/is_pinned, see
      // backend/api/admin_views.py's comment on why that matters.
      await ceeprepApi.post("/admin/notices/", { title, body, is_pinned: isPinned, is_active: true });
      setTitle("");
      setBody("");
      setIsPinned(false);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the notice.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New notice</p>
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="hm-input" />
      <textarea required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Body" rows={3} className="hm-input" />
      <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-muted)]">
        <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
        Pinned (sorts above other notices)
      </label>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Publishing..." : "Publish notice"}
      </button>
    </form>
  );
}

function NoticeRow({ notice, onChanged }) {
  async function toggleActive() {
    await ceeprepApi.patch(`/admin/notices/${notice.id}/`, { is_active: !notice.is_active });
    onChanged();
  }

  async function remove() {
    if (!confirm(`Delete "${notice.title}"? This can't be undone.`)) return;
    await ceeprepApi.del(`/admin/notices/${notice.id}/`);
    onChanged();
  }

  return (
    <div className="hm-card flex items-start justify-between gap-3 p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">
          {notice.is_pinned && "📌 "}{notice.title}
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">{notice.body}</p>
      </div>
      <div className="flex flex-none items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${notice.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
          {notice.is_active ? "Active" : "Hidden"}
        </span>
        <button onClick={toggleActive} className="hm-btn-outline text-xs">{notice.is_active ? "Hide" : "Show"}</button>
        <button onClick={remove} className="text-xs font-semibold text-brand-red">Delete</button>
      </div>
    </div>
  );
}

function NoticesContent() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    ceeprepApi.get("/admin/notices/").then(setNotices).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }

  useEffect(load, []);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Notices</h1>
      <NoticeForm onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : notices.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No notices yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {notices.map((n) => <NoticeRow key={n.id} notice={n} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePrepNoticesPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <NoticesContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
