"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function UnitForm({ subjectId, onCreated }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/content-units/", { subject: subjectId, name, is_active: true });
      setName("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the unit.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="New unit name" className="hm-input flex-1" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Create</button>
    </form>
  );
}

function SubjectDetailContent() {
  const { id } = useParams();
  const [subject, setSubject] = useState(null);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get(`/admin/content-units/?subject=${id}`),
    ]).then(([subjects, us]) => {
      setSubject(subjects.find((s) => String(s.id) === String(id)) || null);
      setUnits(us);
    }).finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  async function toggleActive(unit) {
    await ceephysicsApi.patch(`/admin/content-units/${unit.id}/`, { is_active: !unit.is_active });
    load();
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      {subject && <Link href={`/ceephysics/content/courses/${subject.course}`} className="text-xs font-semibold text-[var(--color-text-muted)]">← Back</Link>}
      <h1 className="text-lg font-bold text-[var(--color-text)]">{subject?.name || "Subject"} — Units</h1>
      <UnitForm subjectId={id} onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : units.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No units yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {units.map((u) => (
            <div key={u.id} className="hm-card flex items-center justify-between p-4">
              <Link href={`/ceephysics/content/units/${u.id}`} className="text-sm font-semibold text-[var(--color-text)] hover:text-brand-blue">
                {u.name}
              </Link>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${u.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
                  {u.is_active ? "Active" : "Hidden"}
                </span>
                <button onClick={() => toggleActive(u)} className="hm-btn-outline text-xs">{u.is_active ? "Hide" : "Show"}</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsSubjectDetailPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <SubjectDetailContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
