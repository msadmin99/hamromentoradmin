"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi } from "@/lib/ceeprepApi";

function CourseForm({ onCreated }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceeprepApi.post("/admin/courses/", { name, is_active: true });
      setName("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the course.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New course name" className="hm-input flex-1" />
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
      <h1 className="text-lg font-bold text-[var(--color-text)]">Courses</h1>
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
