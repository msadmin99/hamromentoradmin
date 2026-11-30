"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi } from "@/lib/ceeprepApi";

function SubjectForm({ onCreated }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await ceeprepApi.post("/admin/qbank/subjects/", { name, is_active: true });
      setName("");
      onCreated();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New QBank subject" className="hm-input flex-1" />
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Create</button>
    </form>
  );
}

function ChapterForm({ subjectId, onCreated }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await ceeprepApi.post("/admin/qbank/chapters/", { subject: subjectId, name, is_active: true });
      setName("");
      onCreated();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New chapter" className="hm-input flex-1" />
      <button type="submit" disabled={submitting} className="hm-btn-outline text-xs">Add</button>
    </form>
  );
}

function SubjectCard({ subject, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [chapters, setChapters] = useState([]);
  const [loaded, setLoaded] = useState(false);

  function loadChapters() {
    ceeprepApi.get(`/admin/qbank/chapters/?subject=${subject.id}`).then((data) => { setChapters(data); setLoaded(true); });
  }

  function toggle() {
    setExpanded((v) => !v);
    if (!loaded) loadChapters();
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-[var(--color-text)]">{subject.name}</p>
        <button onClick={toggle} className="hm-btn-outline text-xs">{expanded ? "Close" : "Chapters"}</button>
      </div>
      {expanded && (
        <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
          <ChapterForm subjectId={subject.id} onCreated={loadChapters} />
          {chapters.map((c) => (
            <Link key={c.id} href={`/ceeprep/qbank/chapters/${c.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]">
              <span>{c.name}</span>
              <span className="text-xs text-brand-blue">Manage questions →</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function QbankContent() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    ceeprepApi.get("/admin/qbank/subjects/").then(setSubjects).finally(() => setLoading(false));
  }

  useEffect(load, []);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-[var(--color-text)]">QBank Subjects</h1>
        <Link href="/ceeprep/qbank/bulk-import" className="hm-btn-outline text-xs">Bulk upload MCQs</Link>
      </div>
      <SubjectForm onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : (
        <div className="flex flex-col gap-3">
          {subjects.map((s) => <SubjectCard key={s.id} subject={s} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePrepQbankPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <QbankContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
