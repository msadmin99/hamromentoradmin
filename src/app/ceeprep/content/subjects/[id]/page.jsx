"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi } from "@/lib/ceeprepApi";

function ChapterForm({ subjectId, onCreated }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceeprepApi.post("/admin/content-chapters/", { subject: subjectId, name, is_active: true });
      setName("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the chapter.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New chapter name" className="hm-input flex-1" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Create</button>
    </form>
  );
}

function SubjectDetailContent() {
  const { id } = useParams();
  const [subject, setSubject] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([
      ceeprepApi.get("/admin/content-subjects/"),
      ceeprepApi.get(`/admin/content-chapters/?subject=${id}`),
    ]).then(([subjects, chaps]) => {
      setSubject(subjects.find((s) => String(s.id) === String(id)) || null);
      setChapters(chaps);
    }).finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  async function toggleActive(chapter) {
    await ceeprepApi.patch(`/admin/content-chapters/${chapter.id}/`, { is_active: !chapter.is_active });
    load();
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      {subject && <Link href={`/ceeprep/content/courses/${subject.course}`} className="text-xs font-semibold text-[var(--color-text-muted)]">← Back</Link>}
      <h1 className="text-lg font-bold text-[var(--color-text)]">{subject?.name || "Subject"} — Chapters</h1>
      <ChapterForm subjectId={id} onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : chapters.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No chapters yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {chapters.map((c) => (
            <div key={c.id} className="hm-card flex items-center justify-between p-4">
              <Link href={`/ceeprep/content/chapters/${c.id}`} className="text-sm font-semibold text-[var(--color-text)] hover:text-brand-blue">
                {c.name}
              </Link>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${c.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
                  {c.is_active ? "Active" : "Hidden"}
                </span>
                <button onClick={() => toggleActive(c)} className="hm-btn-outline text-xs">{c.is_active ? "Hide" : "Show"}</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePrepSubjectDetailPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <SubjectDetailContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
