"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const QUESTION_TYPES = [
  { value: "mcq", label: "Multiple choice" },
  { value: "short", label: "Short answer" },
  { value: "long", label: "Long answer" },
  { value: "numerical", label: "Numerical" },
];

function useGradeXiiChapters() {
  const [chapters, setChapters] = useState([]);
  useEffect(() => {
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ]).then(([units, subjects, allChapters]) => {
      const xiiUnitIds = new Set(units.filter((u) => u.grade_classification === "xii").map((u) => u.id));
      const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]));
      const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
      setChapters(
        allChapters
          .filter((c) => xiiUnitIds.has(c.unit))
          .map((c) => {
            const unit = unitById[c.unit];
            const subject = unit ? subjectById[unit.subject] : null;
            return { ...c, label: [subject?.name, unit?.name, c.name].filter(Boolean).join(" › ") };
          }),
      );
    });
  }, []);
  return chapters;
}

function PastQuestionForm({ chapters, onCreated }) {
  const [chapterId, setChapterId] = useState("");
  const [nebYear, setNebYear] = useState("");
  const [questionNumber, setQuestionNumber] = useState("");
  const [marks, setMarks] = useState("");
  const [questionType, setQuestionType] = useState("long");
  const [questionText, setQuestionText] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!chapterId && chapters.length) setChapterId(String(chapters[0].id));
  }, [chapters, chapterId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/grade12/past-questions/", {
        chapter: Number(chapterId), neb_year: nebYear, question_number: questionNumber,
        marks: marks === "" ? null : Number(marks), question_type: questionType, question_text: questionText,
      });
      setNebYear(""); setQuestionNumber(""); setMarks(""); setQuestionText("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the past question.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New NEB past question</p>
      <select required value={chapterId} onChange={(e) => setChapterId(e.target.value)} className="hm-input">
        <option value="" disabled>Select a Grade-XII chapter</option>
        {chapters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <div className="flex flex-wrap gap-2">
        <input required value={nebYear} onChange={(e) => setNebYear(e.target.value)} placeholder="NEB year (e.g. 2081)" className="hm-input flex-1" />
        <input value={questionNumber} onChange={(e) => setQuestionNumber(e.target.value)} placeholder="Question number (optional)" className="hm-input flex-1" />
        <input type="number" value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="Marks" className="hm-input w-24" />
        <select value={questionType} onChange={(e) => setQuestionType(e.target.value)} className="hm-input w-auto">
          {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <textarea required value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="Question text, preserved verbatim from the original paper" rows={3} className="hm-input" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting || !chapters.length} className="hm-btn-primary self-start text-xs">
        {submitting ? "Creating..." : "Create (draft)"}
      </button>
    </form>
  );
}

const VERIFICATION_TONE = {
  verified: "bg-brand-green-light text-brand-green",
  unverified: "bg-amber-50 text-amber-700",
  rejected: "bg-rose-50 text-rose-700",
};

function PastQuestionRow({ pq, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [solutionBlocksText, setSolutionBlocksText] = useState(JSON.stringify(pq.written_solution_blocks || [], null, 2));
  const [isFreePreview, setIsFreePreview] = useState(pq.is_free_preview);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function toggleStatus() {
    await ceephysicsApi.patch(`/admin/grade12/past-questions/${pq.id}/`, { status: pq.status === "published" ? "draft" : "published" });
    onChanged();
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      let blocks;
      try {
        blocks = JSON.parse(solutionBlocksText);
      } catch {
        setError("Written solution blocks must be valid JSON.");
        setSaving(false);
        return;
      }
      await ceephysicsApi.patch(`/admin/grade12/past-questions/${pq.id}/`, {
        written_solution_blocks: blocks, is_free_preview: isFreePreview,
      });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  async function setVerification(value) {
    setError("");
    try {
      await ceephysicsApi.post(`/admin/grade12/past-questions/${pq.id}/verify/`, { verification_status: value });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't change verification status.");
    }
  }

  async function remove() {
    if (!confirm("Delete this past question?")) return;
    await ceephysicsApi.del(`/admin/grade12/past-questions/${pq.id}/`);
    onChanged();
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">
            NEB {pq.neb_year} {pq.question_number && `· Q${pq.question_number}`} · {pq.marks ?? "—"} marks · {pq.question_type}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">{pq.chapter_name}</p>
          <p className="mt-1 text-sm text-[var(--color-text)]">{pq.question_text}</p>
        </div>
        <div className="flex flex-none flex-col items-end gap-2">
          {pq.is_free_preview && <span className="rounded-full bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase text-brand-blue">Free sample</span>}
          {/* G12-7TAB Task F: authenticity is visible at a glance. Only
              an administrator can reach "verified" -- no import can. */}
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${VERIFICATION_TONE[pq.verification_status] || VERIFICATION_TONE.unverified}`}>
            {(pq.verification_status || "unverified").replace("_", " ")}
          </span>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${pq.status === "published" ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
            {pq.status}
          </span>
          <button onClick={() => setExpanded((v) => !v)} className="hm-btn-outline text-xs">{expanded ? "Close" : "Edit"}</button>
        </div>
      </div>
      {expanded && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[var(--color-border)] pt-3">
          <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
            <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
            Free sample (written solution visible without a Grade-XII subscription)
          </label>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">
              Written solution (content-block JSON -- same schema/editor as QBank&apos;s Explanation Builder)
            </label>
            <textarea value={solutionBlocksText} onChange={(e) => setSolutionBlocksText(e.target.value)} rows={6} className="hm-input font-mono text-xs" />
          </div>
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <div className="flex gap-2">
            <button onClick={save} disabled={saving} className="hm-btn-primary text-xs">{saving ? "Saving..." : "Save"}</button>
            <button onClick={toggleStatus} className="hm-btn-outline text-xs">{pq.status === "published" ? "Unpublish" : "Publish"}</button>
            <button onClick={remove} className="text-xs font-semibold text-brand-red">Delete</button>
          </div>
          <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
            <p className="text-xs font-semibold text-[var(--color-text)]">Authenticity</p>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Mark this question verified only after checking it against an authentic paper. A rejected question can never be
              published. Imported questions always arrive unverified.
            </p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setVerification("verified")} className="hm-btn-outline text-xs">Mark verified</button>
              <button onClick={() => setVerification("unverified")} className="hm-btn-outline text-xs">Mark unverified</button>
              <button onClick={() => setVerification("rejected")} className="hm-btn-outline text-xs text-brand-red">Reject</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GradeXiiPastQuestionsContent() {
  const chapters = useGradeXiiChapters();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nebYear, setNebYear] = useState("");
  const [questionType, setQuestionType] = useState("");

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (nebYear) params.set("neb_year", nebYear);
    if (questionType) params.set("question_type", questionType);
    const qs = params.toString();
    ceephysicsApi.get(`/admin/grade12/past-questions/${qs ? `?${qs}` : ""}`).then(setRows).finally(() => setLoading(false));
  }

  useEffect(load, [nebYear, questionType]);

  const years = useMemo(() => Array.from(new Set(rows.map((r) => r.neb_year))).sort().reverse(), [rows]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Grade-XII Physics</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII NEB Past Questions</h1>

      <PastQuestionForm chapters={chapters} onCreated={load} />

      <div className="flex flex-wrap gap-2">
        <select value={nebYear} onChange={(e) => setNebYear(e.target.value)} className="hm-input w-auto">
          <option value="">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={questionType} onChange={(e) => setQuestionType(e.target.value)} className="hm-input w-auto">
          <option value="">All question types</option>
          {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No past questions match.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((pq) => <PastQuestionRow key={pq.id} pq={pq} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsGrade12PastQuestionsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <GradeXiiPastQuestionsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
