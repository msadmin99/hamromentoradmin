"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function ChapterForm({ unitId, onCreated }) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/content-chapters/", { unit: unitId, name, is_active: true });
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

// G12-CP04: the canonical Grade-XII curriculum signal (UAC-03) is
// Unit.grade_classification -- cascades automatically down to every
// Chapter/Topic/Subtopic beneath it that doesn't set its own. This is
// the one place staff can actually set it (previously only writable
// via reconcile_curriculum or a shell session).
const GRADE_CLASSIFICATION_OPTIONS = [
  { value: "", label: "(unclassified)" },
  { value: "xi", label: "Grade XI" },
  { value: "xii", label: "Grade XII" },
  { value: "cee", label: "CEE / MECEE-BL entrance" },
];

function GradeClassificationEditor({ unit, onChanged }) {
  const [saving, setSaving] = useState(false);

  async function save(value) {
    setSaving(true);
    try {
      await ceephysicsApi.patch(`/admin/content-units/${unit.id}/`, { grade_classification: value });
      onChanged();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="hm-card flex items-center justify-between p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">Grade classification</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          Cascades to every chapter/topic/subtopic beneath this unit that doesn&apos;t set its own --
          tag this unit &quot;Grade XII&quot; to make its content (and only its content) part of the
          Grade-XII module.
        </p>
      </div>
      <select
        value={unit.grade_classification || ""} disabled={saving}
        onChange={(e) => save(e.target.value)} className="hm-input w-auto"
      >
        {GRADE_CLASSIFICATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function UnitDetailContent() {
  const { id } = useParams();
  const [unit, setUnit] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  function load() {
    setLoading(true);
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get(`/admin/content-chapters/?unit=${id}`),
    ]).then(([units, chaps]) => {
      setUnit(units.find((u) => String(u.id) === String(id)) || null);
      setChapters(chaps);
    }).finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  async function toggleActive(chapter) {
    await ceephysicsApi.patch(`/admin/content-chapters/${chapter.id}/`, { is_active: !chapter.is_active });
    load();
  }

  const filteredChapters = chapters.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      {unit && <Link href={`/ceephysics/content/subjects/${unit.subject}`} className="text-xs font-semibold text-[var(--color-text-muted)]">← Back</Link>}
      <h1 className="text-lg font-bold text-[var(--color-text)]">{unit?.name || "Unit"} — Chapters</h1>
      {unit && <GradeClassificationEditor unit={unit} onChanged={load} />}
      <ChapterForm unitId={id} onCreated={load} />
      {chapters.length > 3 && (
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chapters..." className="hm-input" />
      )}
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : filteredChapters.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{search ? "No chapters match." : "No chapters yet."}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredChapters.map((c) => (
            <div key={c.id} className="hm-card flex items-center justify-between p-4">
              <Link href={`/ceephysics/content/chapters/${c.id}`} className="text-sm font-semibold text-[var(--color-text)] hover:text-brand-blue">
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

export default function CeePhysicsUnitDetailPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <UnitDetailContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
