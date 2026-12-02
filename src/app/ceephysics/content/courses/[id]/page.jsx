"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function SubjectForm({ courseId, onCreated }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/content-subjects/", { course: courseId, name, is_active: true });
      setName("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the subject.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New subject name" className="hm-input flex-1" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Create</button>
    </form>
  );
}

function CourseDetailContent() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([
      ceephysicsApi.get("/admin/courses/"),
      ceephysicsApi.get(`/admin/content-subjects/?course=${id}`),
    ]).then(([courses, subjs]) => {
      setCourse(courses.find((c) => String(c.id) === String(id)) || null);
      setSubjects(subjs);
    }).finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  async function toggleActive(subject) {
    await ceephysicsApi.patch(`/admin/content-subjects/${subject.id}/`, { is_active: !subject.is_active });
    load();
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/content" className="text-xs font-semibold text-[var(--color-text-muted)]">← All courses</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">{course?.name || "Course"} — Subjects</h1>
      <SubjectForm courseId={id} onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : subjects.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No subjects yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {subjects.map((s) => (
            <div key={s.id} className="hm-card flex items-center justify-between p-4">
              <Link href={`/ceephysics/content/subjects/${s.id}`} className="text-sm font-semibold text-[var(--color-text)] hover:text-brand-blue">
                {s.name}
              </Link>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${s.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
                  {s.is_active ? "Active" : "Hidden"}
                </span>
                <button onClick={() => toggleActive(s)} className="hm-btn-outline text-xs">{s.is_active ? "Hide" : "Show"}</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsCourseDetailPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <CourseDetailContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
