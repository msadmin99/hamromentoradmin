"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import CurriculumTree from "@/components/ceephysics/CurriculumTree";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Curriculum Management (CP-06, owner-approved 2026-12-05): a
// three-panel Subject->Unit->Chapter->Topic->Subtopic manager so the
// owner isn't navigating between four separate flat pages for routine
// academic organization. Create/edit/delete all go through the
// existing per-level admin endpoints (admin_content_views.py) --
// this page is a better navigation surface over them, not a new
// content model.

const KIND_ENDPOINT = {
  subject: "content-subjects", unit: "content-units", chapter: "content-chapters",
  topic: "content-topics", subtopic: "content-subtopics",
};
const KIND_LABEL = { subject: "Subject", unit: "Unit", chapter: "Chapter", topic: "Topic", subtopic: "Subtopic" };
const CHILD_KIND = { subject: "unit", unit: "chapter", chapter: "topic", topic: "subtopic" };
const PARENT_FIELD = { unit: "subject", chapter: "unit", topic: "chapter", subtopic: "topic" };
const GRADE_OPTIONS = [
  { value: "", label: "— (inherit/none)" },
  { value: "xi", label: "Grade XI" },
  { value: "xii", label: "Grade XII" },
];
const SOURCE_TYPE_OPTIONS = [
  { value: "official", label: "Official (CDC/NEB)" },
  { value: "faculty", label: "Faculty-authored" },
];

function EditField({ label, children }) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-semibold text-[var(--color-text-muted)]">{label}</span>
      {children}
    </label>
  );
}

function CreateChildForm({ parentKind, parentId, onCreated }) {
  const childKind = CHILD_KIND[parentKind];
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!childKind) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/${KIND_ENDPOINT[childKind]}/`, { [PARENT_FIELD[childKind]]: parentId, name });
      setName("");
      onCreated();
    } catch (err) {
      setError(err.message || `Couldn't create this ${KIND_LABEL[childKind].toLowerCase()}.`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-start gap-2">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={`New ${KIND_LABEL[childKind].toLowerCase()} name`} className="hm-input flex-1" />
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Add {KIND_LABEL[childKind].toLowerCase()}</button>
    </form>
  );
}

function CenterPanel({ selected, onChanged, onDeleted }) {
  const { kind, id, node } = selected;
  const [name, setName] = useState(node.name);
  const [order, setOrder] = useState(node.order);
  const [isActive, setIsActive] = useState(node.is_active);
  const [gradeClassification, setGradeClassification] = useState(node.grade_classification || "");
  const [sourceType, setSourceType] = useState(node.source_type || "faculty");
  const [sourceReference, setSourceReference] = useState(node.source_reference || "");
  const [curriculumVersion, setCurriculumVersion] = useState(node.curriculum_version || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    setName(node.name); setOrder(node.order); setIsActive(node.is_active);
    setGradeClassification(node.grade_classification || "");
    setSourceType(node.source_type || "faculty");
    setSourceReference(node.source_reference || "");
    setCurriculumVersion(node.curriculum_version || "");
    setDeleteError("");
    setError("");
  }, [kind, id]);

  const hasCurriculumMetadata = kind !== "subject";

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = { name, order: Number(order), is_active: isActive };
      if (hasCurriculumMetadata) {
        Object.assign(payload, {
          grade_classification: gradeClassification,
          source_type: sourceType,
          source_reference: sourceReference,
          curriculum_version: curriculumVersion,
        });
      }
      await ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${id}/`, payload);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Delete this ${KIND_LABEL[kind].toLowerCase()}? This only works if it has no children or resources attached.`)) return;
    setDeleteError("");
    try {
      await ceephysicsApi.del(`/admin/${KIND_ENDPOINT[kind]}/${id}/`);
      onDeleted();
    } catch (err) {
      setDeleteError(err.data?.detail || err.message || "Couldn't delete this.");
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">{KIND_LABEL[kind]}</p>
        <h2 className="text-base font-bold text-[var(--color-text)]">{node.name}</h2>
      </div>

      <form onSubmit={handleSave} className="hm-card flex flex-col gap-3 p-4">
        <EditField label="Name">
          <input required value={name} onChange={(e) => setName(e.target.value)} className="hm-input" />
        </EditField>
        <div className="flex gap-3">
          <EditField label="Teaching order (lower = earlier)">
            <input type="number" value={order} onChange={(e) => setOrder(e.target.value)} className="hm-input w-28" />
          </EditField>
          <EditField label="Visibility">
            <label className="flex items-center gap-2 pt-1.5 text-xs">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              {isActive ? "Visible to students" : "Hidden"}
            </label>
          </EditField>
        </div>

        {hasCurriculumMetadata && (
          <>
            <div className="flex gap-3">
              <EditField label="Grade classification">
                <select value={gradeClassification} onChange={(e) => setGradeClassification(e.target.value)} className="hm-input">
                  {GRADE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </EditField>
              <EditField label="Curriculum source">
                <select value={sourceType} onChange={(e) => setSourceType(e.target.value)} className="hm-input">
                  {SOURCE_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </EditField>
            </div>
            <EditField label="Curriculum version (e.g. NEB-2076-Physics)">
              <input value={curriculumVersion} onChange={(e) => setCurriculumVersion(e.target.value)} className="hm-input" />
            </EditField>
            <EditField label="Source reference / citation">
              <textarea value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} rows={2} className="hm-input" />
            </EditField>
            <p className="text-[10px] text-[var(--color-text-muted)]">
              Changing the teaching order above never touches this source metadata -- they&apos;re independent fields.
            </p>
          </>
        )}

        {error && <p className="text-xs text-brand-red">{error}</p>}
        <div className="flex items-center justify-between">
          <button type="submit" disabled={saving} className="hm-btn-primary text-xs">{saving ? "Saving..." : "Save changes"}</button>
          <button type="button" onClick={handleDelete} className="text-xs font-semibold text-brand-red">Delete {KIND_LABEL[kind].toLowerCase()}</button>
        </div>
        {deleteError && <p className="text-xs text-brand-red">{deleteError}</p>}
      </form>

      {CHILD_KIND[kind] && (
        <div className="hm-card flex flex-col gap-2 p-4">
          <p className="text-xs font-semibold text-[var(--color-text)]">Add a {KIND_LABEL[CHILD_KIND[kind]].toLowerCase()}</p>
          <CreateChildForm parentKind={kind} parentId={id} onCreated={onChanged} />
        </div>
      )}
    </div>
  );
}

// CP-07 (2026-12-05): a Chapter/Topic/Subtopic's unified_chapter/topic/
// subtopic tag is a real, queryable relationship (reused from UC-01,
// no schema change) -- fetch the *actual* matching QBank questions and
// QAD sets instead of only showing a count, so "Manage" links go
// straight to where each one already lives (a QBank question's own
// qbank.Chapter edit page). QAD has no per-set detail route yet, so its
// matches link into the general QAD screen -- still real data, just a
// coarser jump target.
const FILTER_PARAM = { chapter: 'unified_chapter', topic: 'topic', subtopic: 'subtopic' };

function FilteredResourceList({ kind, nodeId }) {
  const [questions, setQuestions] = useState(null);
  const [sets, setSets] = useState(null);
  const filterKey = FILTER_PARAM[kind];

  useEffect(() => {
    if (!filterKey) { setQuestions(null); setSets(null); return; }
    setQuestions(null); setSets(null);
    ceephysicsApi.get(`/admin/qbank/questions/?${filterKey}=${nodeId}`).then(setQuestions).catch(() => setQuestions([]));
    ceephysicsApi.get(`/admin/qad/sets/?${filterKey}=${nodeId}`).then(setSets).catch(() => setSets([]));
  }, [kind, nodeId, filterKey]);

  if (!filterKey) {
    return <p className="text-xs text-[var(--color-text-muted)]">Select a chapter, topic or subtopic to see its exact tagged questions/sets here (Subjects and Units only show aggregate counts).</p>;
  }

  return (
    <>
      <div className="hm-card p-3">
        <p className="text-sm font-semibold text-[var(--color-text)]">Common QBank</p>
        {questions === null ? (
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">Loading...</p>
        ) : questions.length === 0 ? (
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">No questions tagged here yet.</p>
        ) : (
          <div className="mt-2 flex flex-col gap-1.5">
            {questions.map((q) => (
              <Link key={q.id} href={q.chapter ? `/ceephysics/qbank/chapters/${q.chapter}` : '/ceephysics/qbank'}
                className="flex items-center justify-between rounded-lg px-2 py-1 text-xs hover:bg-[var(--color-surface-muted)]">
                <span className="truncate">{q.text}</span>
                <span className="flex-none text-brand-blue">{q.chapter_name || '—'} →</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="hm-card p-3">
        <p className="text-sm font-semibold text-[var(--color-text)]">Common QAD</p>
        {sets === null ? (
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">Loading...</p>
        ) : sets.length === 0 ? (
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">No QAD sets tagged here yet.</p>
        ) : (
          <div className="mt-2 flex flex-col gap-1.5">
            {sets.map((s) => (
              <Link key={s.id} href="/ceephysics/qad"
                className="flex items-center justify-between rounded-lg px-2 py-1 text-xs hover:bg-[var(--color-surface-muted)]">
                <span className="truncate">{s.title}</span>
                <span className="flex-none text-brand-blue">Open →</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function RightPanel({ selected }) {
  const { kind, id, node } = selected;
  const lectureCount = node.lecture_count ?? 0;

  return (
    <div className="flex flex-col gap-3 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Associated resources</p>

      <div className="hm-card flex items-center justify-between p-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">Lectures &amp; notes</p>
          <p className="text-xs text-[var(--color-text-muted)]">{lectureCount} lecture(s)</p>
        </div>
        {kind === "chapter" ? (
          <Link href={`/ceephysics/content/chapters/${node.id}`} className="hm-btn-outline text-xs">Manage →</Link>
        ) : (
          <Link href="/ceephysics/content" className="hm-btn-outline text-xs">Courses →</Link>
        )}
      </div>

      <FilteredResourceList kind={kind} nodeId={id} />

      <div className="hm-card p-3">
        <p className="text-sm font-semibold text-[var(--color-text)]">Physics PYQs</p>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          PYQs are organized by exam board &amp; year, not by chapter -- there&apos;s no direct link from this node.
        </p>
        <Link href="/ceephysics/pyq" className="hm-btn-outline mt-2 inline-block text-xs">Open PYQs →</Link>
      </div>

      <div className="hm-card p-3">
        <p className="text-sm font-semibold text-[var(--color-text)]">Grade-XII module</p>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          Grade-XII has its own separate course/curriculum tree (architecturally distinct for now) -- switch the
          course selector above to manage it, or open its dedicated screen.
        </p>
        <Link href="/ceephysics/grade12" className="hm-btn-outline mt-2 inline-block text-xs">Open Grade-XII →</Link>
      </div>
    </div>
  );
}

function CurriculumContent() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    ceephysicsApi.get("/admin/courses/").then((data) => {
      setCourses(data);
      if (data.length > 0) setCourseId(data[0].id);
    });
  }, []);

  function handleSelect(kind, node) {
    setSelected({ kind, id: node.id, node });
  }

  function handleChanged() {
    setRefreshKey((k) => k + 1);
    setSelected(null);
  }

  return (
    <div className="flex h-[calc(100vh-56px)] flex-col">
      <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Curriculum Management</h1>
        <select
          value={courseId || ""}
          onChange={(e) => { setCourseId(Number(e.target.value)); setSelected(null); }}
          className="hm-input w-auto text-xs"
        >
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-0 flex-none border-b border-[var(--color-border)] bg-white lg:w-72 lg:border-b-0 lg:border-r">
          {courseId && <CurriculumTree courseId={courseId} selected={selected} onSelect={handleSelect} refreshKey={refreshKey} />}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] lg:border-b-0 lg:border-r">
          {selected ? (
            <CenterPanel selected={selected} onChanged={handleChanged} onDeleted={handleChanged} />
          ) : (
            <div className="flex h-full items-center justify-center p-8">
              <p className="text-sm text-[var(--color-text-muted)]">Select a Subject, Unit, Chapter, Topic or Subtopic on the left to view and edit it.</p>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-none overflow-y-auto bg-white lg:w-80">
          {selected ? <RightPanel selected={selected} /> : (
            <div className="p-4"><p className="text-xs text-[var(--color-text-muted)]">Resources for the selected record will appear here.</p></div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CeePhysicsCurriculumPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <CurriculumContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
