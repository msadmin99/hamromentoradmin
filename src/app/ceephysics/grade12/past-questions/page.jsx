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

function PastQuestionRow({ pq, onChanged, selected, onToggleSelect }) {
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
        <div className="flex items-start gap-3">
          {/* G12-PASTQ bulk: one checkbox per row, so a reviewer who has
              just checked a whole paper against the scan can mark every
              question in it at once instead of 361 times. */}
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect(pq.id)}
            aria-label={`Select NEB ${pq.neb_year} question ${pq.question_number || pq.id}`}
            className="mt-1 h-4 w-4 flex-none"
          />
          <div>
            <p className="text-sm font-semibold text-[var(--color-text)]">
              NEB {pq.neb_year} {pq.question_number && `· Q${pq.question_number}`} · {pq.marks ?? "—"} marks · {pq.question_type}
              {pq.is_container && <span className="ml-2 text-[10px] font-bold uppercase text-[var(--color-text-muted)]">container</span>}
              {pq.parent && <span className="ml-2 text-[10px] font-bold uppercase text-[var(--color-text-muted)]">subpart</span>}
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {pq.chapter_name}{pq.paper_label ? ` · ${pq.paper_label}` : ""}
              {pq.choice_group ? ` · choice ${pq.choice_group}${pq.choice_branch ? ` (branch ${pq.choice_branch})` : ""}` : ""}
            </p>
            <p className="mt-1 text-sm text-[var(--color-text)]">{pq.question_text}</p>
          </div>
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

// G12-PASTQ bulk actions. Labels are the administrator's words, the
// `action` values are the API's. "Save" means "save as draft" -- the
// counterpart to Publish, not a second way of writing the record.
const BULK_ACTIONS = [
  { action: "verify", label: "Mark verified" },
  { action: "unverify", label: "Mark unverified" },
  { action: "reject", label: "Reject", danger: true },
  { action: "save_draft", label: "Save as draft" },
  { action: "publish", label: "Publish" },
  { action: "delete", label: "Delete", danger: true },
];

// The API refuses more than 500 ids in one call, so a selection larger
// than that is sent in consecutive batches and the counts added up.
const BULK_BATCH = 500;

function BulkActionBar({ ids, onDone, onClear }) {
  const [running, setRunning] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function run(action, label, danger) {
    if (!ids.length) return;
    const verb = action === "delete"
      ? `Delete ${ids.length} selected past question(s)? This also removes any subparts and cannot be undone.`
      : `${label} for ${ids.length} selected past question(s)?`;
    if (!confirm(verb)) return;
    setRunning(action);
    setError("");
    setResult(null);
    const totals = { requested: 0, matched: 0, changed: 0, rows_removed: 0, unpublished: 0, not_yet_visible: 0, refused_rejected: 0, missing: 0 };
    try {
      for (let i = 0; i < ids.length; i += BULK_BATCH) {
        const body = { ids: ids.slice(i, i + BULK_BATCH), action };
        if (action === "delete") body.confirm = true;
        const resp = await ceephysicsApi.post("/admin/grade12/neb/past-questions/bulk/", body);
        totals.requested += resp.requested || 0;
        totals.matched += resp.matched || 0;
        totals.changed += resp.changed || 0;
        totals.rows_removed += resp.rows_removed || 0;
        totals.unpublished += resp.unpublished || 0;
        totals.not_yet_visible += resp.not_yet_visible || 0;
        totals.refused_rejected += resp.refused_rejected || 0;
        totals.missing += (resp.missing || []).length;
      }
      setResult({ action, label, danger, ...totals });
      onDone();
    } catch (err) {
      setError(err.message || "The bulk action failed. Nothing in that batch was changed.");
    } finally {
      setRunning("");
    }
  }

  return (
    <div className="hm-card sticky top-0 z-10 flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-[var(--color-text)]">
          {ids.length} selected
        </p>
        {BULK_ACTIONS.map((a) => (
          <button
            key={a.action}
            onClick={() => run(a.action, a.label, a.danger)}
            disabled={!ids.length || !!running}
            className={`hm-btn-outline text-xs ${a.danger ? "text-brand-red" : ""}`}
          >
            {running === a.action ? "Working..." : a.label}
          </button>
        ))}
        <button onClick={onClear} disabled={!ids.length || !!running} className="text-xs font-semibold text-[var(--color-text-muted)]">
          Clear selection
        </button>
      </div>
      <p className="text-[11px] text-[var(--color-text-muted)]">
        A student sees a question only when the question is verified AND published AND its paper is verified.
        Publishing on its own is not enough, and a rejected question can never be published.
      </p>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      {result && (
        <div className="rounded-md bg-[var(--color-surface-muted)] p-2 text-xs text-[var(--color-text)]">
          <p className="font-semibold">{result.label}</p>
          <p>
            {result.action === "delete"
              ? `${result.changed} question(s) deleted, ${result.rows_removed} row(s) removed in all including subparts.`
              : `${result.changed} of ${result.matched} question(s) updated.`}
          </p>
          {result.refused_rejected > 0 && (
            <p>{result.refused_rejected} rejected question(s) were left unpublished — a rejected question can never be published.</p>
          )}
          {result.unpublished > 0 && (
            <p>{result.unpublished} published question(s) were returned to draft, because a rejected question can never be published.</p>
          )}
          {result.not_yet_visible > 0 && (
            <p>{result.not_yet_visible} of these are not verified, so students still cannot see them. Mark them verified as well.</p>
          )}
          {result.missing > 0 && <p>{result.missing} selected id(s) no longer exist.</p>}
        </div>
      )}
    </div>
  );
}

function GradeXiiPastQuestionsContent() {
  const chapters = useGradeXiiChapters();
  const [rows, setRows] = useState([]);
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nebYear, setNebYear] = useState("");
  const [questionType, setQuestionType] = useState("");
  const [paper, setPaper] = useState("");
  const [verification, setVerification] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState([]);

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (nebYear) params.set("neb_year", nebYear);
    if (questionType) params.set("question_type", questionType);
    if (paper) params.set("paper", paper);
    if (verification) params.set("verification_status", verification);
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    ceephysicsApi.get(`/admin/grade12/past-questions/${qs ? `?${qs}` : ""}`).then(setRows).finally(() => setLoading(false));
  }

  useEffect(load, [nebYear, questionType, paper, verification, statusFilter]);

  useEffect(() => {
    ceephysicsApi.get("/admin/grade12/neb/papers/").then(setPapers).catch(() => setPapers([]));
  }, []);

  const years = useMemo(() => Array.from(new Set(rows.map((r) => r.neb_year))).sort().reverse(), [rows]);

  // Keep a selection honest: drop ids that the current filter no longer
  // shows, so a bulk action never touches a row off screen.
  const visibleIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const selectedIds = useMemo(
    () => selected.filter((id) => visibleIds.includes(id)),
    [selected, visibleIds],
  );
  const allSelected = visibleIds.length > 0 && selectedIds.length === visibleIds.length;

  function toggleSelect(id) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Grade-XII Physics</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII NEB Past Questions</h1>

      <PastQuestionForm chapters={chapters} onCreated={load} />

      <div className="flex flex-wrap gap-2">
        <select value={paper} onChange={(e) => setPaper(e.target.value)} className="hm-input w-auto">
          <option value="">All papers</option>
          {papers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}{p.verification_status === "verified" ? "" : " (paper unverified)"}
            </option>
          ))}
        </select>
        <select value={nebYear} onChange={(e) => setNebYear(e.target.value)} className="hm-input w-auto">
          <option value="">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={questionType} onChange={(e) => setQuestionType(e.target.value)} className="hm-input w-auto">
          <option value="">All question types</option>
          {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <select value={verification} onChange={(e) => setVerification(e.target.value)} className="hm-input w-auto">
          <option value="">Any verification</option>
          <option value="unverified">Unverified</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="hm-input w-auto">
          <option value="">Any status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No past questions match.</p>
      ) : (
        <>
          <BulkActionBar
            ids={selectedIds}
            onDone={() => { setSelected([]); load(); }}
            onClear={() => setSelected([])}
          />
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => setSelected(allSelected ? [] : visibleIds)}
              className="h-4 w-4"
            />
            Select all {visibleIds.length} question(s) matching these filters
          </label>
          <div className="flex flex-col gap-3">
            {rows.map((pq) => (
              <PastQuestionRow
                key={pq.id}
                pq={pq}
                onChanged={load}
                selected={selectedIds.includes(pq.id)}
                onToggleSelect={toggleSelect}
              />
            ))}
          </div>
        </>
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
