"use client";

/* NEB past papers — the transcription workbench (G12-PASTQ, plan v3).
 *
 * This page exists so transcribing five papers is a managed job rather
 * than a guess. It answers, at a glance, the questions the owner listed:
 * how many papers are entered, how many questions transcribed, how many
 * verified, how many linked to learning content, how many still
 * unlinked, and which are missing marks or a topic.
 *
 * Completeness is always measured against a paper's OWN template. Where
 * a paper has none, this says so rather than measuring it against an
 * assumed 11/8/3 — research for this feature turned up two
 * contradictory published structures for the same paper, so the
 * expected shape is something faculty assert, never something the code
 * knows.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const EXAM_TYPES = [
  { value: "regular", label: "Regular" },
  { value: "supplementary", label: "Supplementary" },
];

const BLANK_PAPER = {
  neb_year: "",
  exam_type: "regular",
  subject_code: "",
  set_label: "",
  curriculum_version: "",
  template_id: "",
  total_marks: "",
  source_reference: "",
  is_source_incomplete: false,
  source_completeness_note: "",
};

function Stat({ label, value, tone }) {
  const toneClass =
    tone === "warn" && value > 0
      ? "text-brand-red"
      : tone === "good" && value > 0
        ? "text-emerald-600"
        : "text-[var(--color-text)]";
  return (
    <div className="hm-card p-3">
      <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
      <p className={`text-xl font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

function CompletenessBar({ completeness }) {
  if (!completeness) return null;
  const { sections, statement, expected_counts: expected } = completeness;
  return (
    <div className="mt-2">
      <p className="text-xs text-[var(--color-text-muted)]">{statement}</p>
      {expected ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {sections.map((section) => (
            <span
              key={section.question_type}
              className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                section.missing > 0
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {section.question_type}: {section.entered}/{section.expected}
              {section.unexpected > 0 ? ` (+${section.unexpected} unexpected)` : ""}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PaperRow({ paper, onVerify, busy }) {
  const c = paper.completeness || {};
  return (
    <div className="hm-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {paper.label}
            {paper.is_source_incomplete ? (
              <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                incomplete source
              </span>
            ) : null}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {paper.curriculum_version}
            {paper.subject_code ? ` · code ${paper.subject_code}` : ""}
            {paper.total_marks ? ` · ${paper.total_marks} marks` : ""}
            {paper.template_id ? "" : " · no template"}
          </p>
          {paper.is_source_incomplete && paper.source_completeness_note ? (
            <p className="mt-1 text-xs text-amber-700">Missing: {paper.source_completeness_note}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
              paper.verification_status === "verified"
                ? "bg-emerald-100 text-emerald-800"
                : paper.verification_status === "rejected"
                  ? "bg-red-100 text-red-800"
                  : "bg-slate-100 text-slate-700"
            }`}
          >
            {paper.verification_status}
          </span>
          {paper.verification_status !== "verified" ? (
            <button
              type="button"
              className="hm-btn-outline text-xs"
              disabled={busy}
              onClick={() => onVerify(paper, "verified")}
            >
              Mark verified
            </button>
          ) : (
            <button
              type="button"
              className="hm-btn-outline text-xs"
              disabled={busy}
              onClick={() => onVerify(paper, "unverified")}
            >
              Un-verify
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 lg:grid-cols-6">
        <span>Entered: <b>{c.questions_entered ?? 0}</b></span>
        <span>Verified: <b>{c.verified ?? 0}</b></span>
        <span>Linked: <b>{c.linked_to_content ?? 0}</b></span>
        <span className={c.unlinked > 0 ? "text-amber-700" : ""}>Unlinked: <b>{c.unlinked ?? 0}</b></span>
        <span className={c.missing_marks > 0 ? "text-brand-red" : ""}>No marks: <b>{c.missing_marks ?? 0}</b></span>
        <span className={c.missing_topic > 0 ? "text-brand-red" : ""}>No topic: <b>{c.missing_topic ?? 0}</b></span>
      </div>

      <CompletenessBar completeness={paper.completeness} />
    </div>
  );
}

function NewPaperForm({ templates, onCreated }) {
  const [form, setForm] = useState(BLANK_PAPER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function set(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/grade12/neb/papers/", {
        ...form,
        template_id: form.template_id || null,
        total_marks: form.total_marks === "" ? null : Number(form.total_marks),
      });
      setForm(BLANK_PAPER);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't add this paper.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="hm-card space-y-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Add a paper</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs">
          Examination year (BS)
          <input
            className="hm-input mt-1" required value={form.neb_year}
            onChange={(e) => set("neb_year", e.target.value)} placeholder="2080"
          />
        </label>
        <label className="text-xs">
          Curriculum version
          <input
            className="hm-input mt-1" required value={form.curriculum_version}
            onChange={(e) => set("curriculum_version", e.target.value)} placeholder="NEB-2078"
          />
        </label>
        <label className="text-xs">
          Examination type
          <select
            className="hm-input mt-1" value={form.exam_type}
            onChange={(e) => set("exam_type", e.target.value)}
          >
            {EXAM_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
        <label className="text-xs">
          Subject code
          <input className="hm-input mt-1" value={form.subject_code}
            onChange={(e) => set("subject_code", e.target.value)} placeholder="102" />
        </label>
        <label className="text-xs">
          Set / group
          <input className="hm-input mt-1" value={form.set_label}
            onChange={(e) => set("set_label", e.target.value)} placeholder="A" />
        </label>
        <label className="text-xs">
          Total marks
          <input className="hm-input mt-1" type="number" value={form.total_marks}
            onChange={(e) => set("total_marks", e.target.value)} placeholder="75" />
        </label>
        <label className="text-xs sm:col-span-2">
          Expected structure (template)
          <select className="hm-input mt-1" value={form.template_id}
            onChange={(e) => set("template_id", e.target.value)}>
            <option value="">No template — completeness cannot be measured</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.name} ({t.curriculum_version})</option>
            ))}
          </select>
        </label>
        <label className="text-xs sm:col-span-3">
          Source reference
          <input className="hm-input mt-1" value={form.source_reference}
            onChange={(e) => set("source_reference", e.target.value)}
            placeholder="NEB 2080 Physics (102), scanned copy held by the department" />
        </label>
      </div>

      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={form.is_source_incomplete}
          onChange={(e) => set("is_source_incomplete", e.target.checked)} />
        We only hold part of this paper
      </label>
      {form.is_source_incomplete ? (
        <label className="block text-xs">
          What is missing
          <input className="hm-input mt-1" required value={form.source_completeness_note}
            onChange={(e) => set("source_completeness_note", e.target.value)}
            placeholder="Page 3 missing; questions 14-18 not available" />
          <span className="mt-1 block text-[11px] text-[var(--color-text-muted)]">
            Every statistic drawn from this paper will carry this warning.
          </span>
        </label>
      ) : null}

      {error ? <p className="text-xs text-brand-red">{error}</p> : null}
      <button type="submit" className="hm-btn" disabled={busy}>
        {busy ? "Adding..." : "Add paper"}
      </button>
    </form>
  );
}

function NebPapersPage() {
  const [data, setData] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    Promise.all([
      ceephysicsApi.get("/admin/grade12/neb/completeness/"),
      ceephysicsApi.get("/admin/grade12/neb/templates/"),
    ])
      .then(([completeness, templateRows]) => {
        setData(completeness);
        setTemplates(templateRows);
      })
      .catch((err) => setError(err.message || "Couldn't load the past-paper dashboard."));
  }, []);

  useEffect(load, [load]);

  async function verify(paper, status) {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/grade12/neb/papers/${paper.id}/verify/`, {
        verification_status: status,
      });
      load();
    } catch (err) {
      setError(err.message || "Couldn't change this paper's verification status.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) return <p className="text-sm text-brand-red">{error}</p>;
  if (!data) return <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>;

  const t = data.totals;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-text)]">NEB past papers</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            Transcription progress. Students only ever see figures drawn from verified papers and verified questions.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/ceephysics/grade12/neb-papers/templates" className="hm-btn-outline text-xs">
            Paper templates
          </Link>
          <Link href="/ceephysics/grade12/neb-papers/groups" className="hm-btn-outline text-xs">
            Repetition groups
          </Link>
          <Link href="/ceephysics/grade12/neb-papers/analytics" className="hm-btn-outline text-xs">
            Analytics preview
          </Link>
          <Link href="/ceephysics/grade12/past-questions" className="hm-btn-outline text-xs">
            Questions
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Papers entered" value={t.papers_entered} />
        <Stat label="Papers verified" value={t.papers_verified} tone="good" />
        <Stat label="Questions transcribed" value={t.questions_transcribed} />
        <Stat label="Questions verified" value={t.questions_verified} tone="good" />
        <Stat label="Linked to content" value={t.questions_linked} tone="good" />
        <Stat label="Still unlinked" value={t.questions_unlinked} tone="warn" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Missing marks" value={t.missing_marks} tone="warn" />
        <Stat label="Missing topic" value={t.missing_topic} tone="warn" />
        <Stat label="Not attached to a paper" value={t.questions_without_paper} tone="warn" />
        <Stat label="Repetition groups" value={t.groups_defined} />
      </div>

      {error ? <p className="text-sm text-brand-red">{error}</p> : null}

      <NewPaperForm templates={templates} onCreated={load} />

      <div className="space-y-3">
        {data.papers.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            No papers entered yet. Add one above, then transcribe its questions.
          </p>
        ) : (
          data.papers.map((paper) => (
            <PaperRow key={paper.id} paper={paper} onVerify={verify} busy={busy} />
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
        <NebPapersPage />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
