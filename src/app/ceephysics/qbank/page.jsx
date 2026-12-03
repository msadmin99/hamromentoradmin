"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// v2.1 §6: QBank is one common Physics library -- no Complete
// Physics/Crash Course division here, ever. The programme filter below
// exists only to keep Grade-XII's own QBank content separately tagged
// from CEE's (same mechanism CEE Prep's reference page uses).
const PROGRAMME_OPTIONS = [
  { value: "cee", label: "CEE" },
  { value: "grade_xii", label: "Grade XII" },
  { value: "grade_xi", label: "Grade XI (reserved)" },
];
const PROGRAMME_LABEL = Object.fromEntries(PROGRAMME_OPTIONS.map((o) => [o.value, o.label]));

function SubjectForm({ onCreated }) {
  const [name, setName] = useState("");
  const [programme, setProgramme] = useState("cee");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await ceephysicsApi.post("/admin/qbank/subjects/", { name, programme, is_active: true });
      setName("");
      onCreated();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-wrap gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New QBank subject" className="hm-input flex-1" />
      <select value={programme} onChange={(e) => setProgramme(e.target.value)} className="hm-input w-auto">
        {PROGRAMME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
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
      await ceephysicsApi.post("/admin/qbank/chapters/", { subject: subjectId, name, is_active: true });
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
    ceephysicsApi.get(`/admin/qbank/chapters/?subject=${subject.id}`).then((data) => { setChapters(data); setLoaded(true); });
  }

  function toggle() {
    setExpanded((v) => !v);
    if (!loaded) loadChapters();
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[var(--color-text)]">{subject.name}</p>
          {subject.programme !== "cee" && (
            <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[9px] font-bold uppercase text-brand-blue">
              {PROGRAMME_LABEL[subject.programme] || subject.programme}
            </span>
          )}
        </div>
        <button onClick={toggle} className="hm-btn-outline text-xs">{expanded ? "Close" : "Chapters"}</button>
      </div>
      {expanded && (
        <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
          <ChapterForm subjectId={subject.id} onCreated={loadChapters} />
          {chapters.map((c) => (
            <Link key={c.id} href={`/ceephysics/qbank/chapters/${c.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]">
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
  const [search, setSearch] = useState("");
  const [programmeFilter, setProgrammeFilter] = useState("all");

  function load() {
    setLoading(true);
    ceephysicsApi.get("/admin/qbank/subjects/").then(setSubjects).finally(() => setLoading(false));
  }

  useEffect(load, []);

  const filtered = subjects.filter((s) => {
    if (programmeFilter !== "all" && s.programme !== programmeFilter) return false;
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-[var(--color-text)]">QBank Subjects</h1>
        <Link href="/ceephysics/qbank/bulk-import" className="hm-btn-outline text-xs">Bulk upload MCQs</Link>
      </div>
      <SubjectForm onCreated={load} />
      <div className="flex flex-wrap gap-2">
        <input
          value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search subjects..." className="hm-input flex-1"
        />
        <select value={programmeFilter} onChange={(e) => setProgrammeFilter(e.target.value)} className="hm-input w-auto">
          <option value="all">All programmes</option>
          {PROGRAMME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No subjects match.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((s) => <SubjectCard key={s.id} subject={s} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsQbankPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <QbankContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
