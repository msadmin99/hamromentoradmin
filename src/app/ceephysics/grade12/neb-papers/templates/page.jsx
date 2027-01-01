"use client";

/* Paper templates — the expected structure of a kind of NEB paper.
 *
 * Faculty define this; the code never assumes it. The owner's review
 * was explicit that "11 MCQ + 8 SAQ + 3 LAQ" must not become a
 * universal rule, and that is not hypothetical: two published sources
 * describe the same paper differently, one of them with "answer any 8
 * of 10". `choose_count` is how that second shape is expressed, and it
 * is what decides whether a question's marks are compulsory or only
 * available to students who pick it.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const QUESTION_TYPES = ["mcq", "short", "long", "numerical"];
const BLANK_SECTION = { label: "", question_type: "mcq", count: 1, marks_each: 1, choose_count: null };

function sectionMarks(section) {
  const answered = section.choose_count ?? section.count ?? 0;
  return answered * (section.marks_each || 0);
}

function SectionEditor({ sections, onChange }) {
  function update(index, field, value) {
    const next = sections.map((s, i) => (i === index ? { ...s, [field]: value } : s));
    onChange(next);
  }

  return (
    <div className="space-y-2">
      {sections.map((section, index) => (
        <div key={index} className="grid items-end gap-2 rounded border border-[var(--color-border)] p-2 sm:grid-cols-6">
          <label className="text-[11px]">
            Label
            <input className="hm-input mt-1" value={section.label || ""}
              onChange={(e) => update(index, "label", e.target.value)} placeholder="A" />
          </label>
          <label className="text-[11px]">
            Type
            <select className="hm-input mt-1" value={section.question_type}
              onChange={(e) => update(index, "question_type", e.target.value)}>
              {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="text-[11px]">
            Questions
            <input className="hm-input mt-1" type="number" min="1" value={section.count}
              onChange={(e) => update(index, "count", Number(e.target.value))} />
          </label>
          <label className="text-[11px]">
            Marks each
            <input className="hm-input mt-1" type="number" min="0" value={section.marks_each}
              onChange={(e) => update(index, "marks_each", Number(e.target.value))} />
          </label>
          <label className="text-[11px]">
            Answer how many
            <input
              className="hm-input mt-1" type="number" min="1" placeholder="all"
              value={section.choose_count ?? ""}
              onChange={(e) => update(index, "choose_count", e.target.value === "" ? null : Number(e.target.value))}
            />
          </label>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--color-text-muted)]">{sectionMarks(section)} marks</span>
            <button type="button" className="text-[11px] text-brand-red"
              onClick={() => onChange(sections.filter((_, i) => i !== index))}>
              Remove
            </button>
          </div>
        </div>
      ))}
      <button type="button" className="hm-btn-outline text-xs"
        onClick={() => onChange([...sections, { ...BLANK_SECTION }])}>
        Add section
      </button>
      <p className="text-[11px] text-[var(--color-text-muted)]">
        Leave &quot;answer how many&quot; blank when every question in the section is compulsory. Setting it lower than
        the question count marks those questions as alternatives, so their marks are reported separately from the
        marks every student must attempt.
      </p>
    </div>
  );
}

function TemplatesPage() {
  const [templates, setTemplates] = useState(null);
  const [form, setForm] = useState({
    name: "", curriculum_version: "", exam_type: "regular",
    subject_code: "", total_marks: "", source_reference: "", sections: [],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    ceephysicsApi.get("/admin/grade12/neb/templates/")
      .then(setTemplates)
      .catch((err) => setError(err.message || "Couldn't load templates."));
  }, []);

  useEffect(load, [load]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/grade12/neb/templates/", {
        ...form,
        total_marks: form.total_marks === "" ? null : Number(form.total_marks),
      });
      setForm({
        name: "", curriculum_version: "", exam_type: "regular",
        subject_code: "", total_marks: "", source_reference: "", sections: [],
      });
      load();
    } catch (err) {
      setError(err.message || "Couldn't save this template.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(template) {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.del(`/admin/grade12/neb/templates/${template.id}/`);
      load();
    } catch (err) {
      setError(err.message || "Couldn't delete this template.");
    } finally {
      setBusy(false);
    }
  }

  const plannedMarks = form.sections.reduce((sum, s) => sum + sectionMarks(s), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-text)]">Paper templates</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            What a paper of this kind is expected to contain. Used only to measure transcription completeness.
          </p>
        </div>
        <Link href="/ceephysics/grade12/neb-papers" className="hm-btn-outline text-xs">Back to papers</Link>
      </div>

      {error ? <p className="text-sm text-brand-red">{error}</p> : null}

      <form onSubmit={submit} className="hm-card space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs sm:col-span-2">
            Name
            <input className="hm-input mt-1" required value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="NEB Grade XII Physics — regular" />
          </label>
          <label className="text-xs">
            Curriculum version
            <input className="hm-input mt-1" required value={form.curriculum_version}
              onChange={(e) => setForm({ ...form, curriculum_version: e.target.value })}
              placeholder="NEB-2078" />
          </label>
          <label className="text-xs">
            Examination type
            <select className="hm-input mt-1" value={form.exam_type}
              onChange={(e) => setForm({ ...form, exam_type: e.target.value })}>
              <option value="regular">Regular</option>
              <option value="supplementary">Supplementary</option>
            </select>
          </label>
          <label className="text-xs">
            Subject code
            <input className="hm-input mt-1" value={form.subject_code}
              onChange={(e) => setForm({ ...form, subject_code: e.target.value })} placeholder="102" />
          </label>
          <label className="text-xs">
            Total marks
            <input className="hm-input mt-1" type="number" value={form.total_marks}
              onChange={(e) => setForm({ ...form, total_marks: e.target.value })} placeholder="75" />
          </label>
          <label className="text-xs sm:col-span-3">
            Where this structure came from
            <input className="hm-input mt-1" value={form.source_reference}
              onChange={(e) => setForm({ ...form, source_reference: e.target.value })}
              placeholder="CDC specification grid, Grade XII Physics" />
          </label>
        </div>

        <SectionEditor sections={form.sections} onChange={(sections) => setForm({ ...form, sections })} />

        <p className="text-xs text-[var(--color-text-muted)]">
          Scoreable marks from these sections: <b>{plannedMarks}</b>
          {form.total_marks !== "" && Number(form.total_marks) !== plannedMarks
            ? ` — does not match the stated total of ${form.total_marks}.`
            : ""}
        </p>

        <button type="submit" className="hm-btn" disabled={busy}>
          {busy ? "Saving..." : "Save template"}
        </button>
      </form>

      <div className="space-y-3">
        {templates === null ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
        ) : templates.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            No templates yet. Papers without one are reported as &quot;no expected structure defined&quot; rather than
            being measured against an assumed format.
          </p>
        ) : (
          templates.map((template) => (
            <div key={template.id} className="hm-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--color-text)]">{template.name}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {template.curriculum_version} · {template.exam_type}
                    {template.subject_code ? ` · code ${template.subject_code}` : ""}
                    {template.total_marks ? ` · ${template.total_marks} marks` : ""}
                    {` · used by ${template.paper_count} paper(s)`}
                  </p>
                  {template.source_reference ? (
                    <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                      Source: {template.source_reference}
                    </p>
                  ) : null}
                </div>
                <button type="button" className="text-xs text-brand-red" disabled={busy}
                  onClick={() => remove(template)}>
                  Delete
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {(template.sections || []).map((section, index) => (
                  <span key={index} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                    {section.label ? `${section.label}: ` : ""}
                    {section.count} × {section.question_type} @ {section.marks_each}
                    {section.choose_count && section.choose_count < section.count
                      ? ` (answer any ${section.choose_count})`
                      : ""}
                  </span>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <TemplatesPage />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
