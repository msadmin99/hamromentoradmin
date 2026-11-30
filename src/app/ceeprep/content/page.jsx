"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi } from "@/lib/ceeprepApi";

// Grade-XII module (G12-05, 2026-11-30): every existing course is 'cee'
// (unchanged default) -- this is just the admin's way to create the
// new free Grade-XII courses alongside CEE's own, in the same list.
const PROGRAMME_OPTIONS = [
  { value: "cee", label: "CEE" },
  { value: "grade_xii", label: "Grade XII (free)" },
  { value: "grade_xi", label: "Grade XI (reserved)" },
];
const PROGRAMME_LABEL = Object.fromEntries(PROGRAMME_OPTIONS.map((o) => [o.value, o.label]));

function CourseForm({ onCreated }) {
  const [name, setName] = useState("");
  const [programme, setProgramme] = useState("cee");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceeprepApi.post("/admin/courses/", { name, programme, is_active: true });
      setName("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the course.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-wrap gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New course name" className="hm-input flex-1" />
      <select value={programme} onChange={(e) => setProgramme(e.target.value)} className="hm-input w-auto">
        {PROGRAMME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Create</button>
    </form>
  );
}

function ContentContent() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    ceeprepApi.get("/admin/courses/").then(setCourses).finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function toggleActive(course) {
    await ceeprepApi.patch(`/admin/courses/${course.id}/`, { is_active: !course.is_active });
    load();
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Courses</h1>
        <Link href="/ceeprep/content/youtube-import" className="hm-btn-outline text-xs">Bulk-import YouTube links</Link>
      </div>
      <CourseForm onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : (
        <div className="flex flex-col gap-3">
          {courses.map((c) => (
            <div key={c.id} className="hm-card flex items-center justify-between p-4">
              <Link href={`/ceeprep/content/courses/${c.id}`} className="text-sm font-semibold text-[var(--color-text)] hover:text-brand-blue">
                {c.name}
              </Link>
              <div className="flex items-center gap-2">
                {c.programme !== "cee" && (
                  <span className="rounded-full bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase text-brand-blue">
                    {PROGRAMME_LABEL[c.programme] || c.programme}
                  </span>
                )}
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

export default function CeePrepContentPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <ContentContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
