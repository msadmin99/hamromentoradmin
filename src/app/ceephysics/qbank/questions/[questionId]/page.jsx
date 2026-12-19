"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import ExplanationBuilder from "@/components/ceephysics/ExplanationBuilder";
import DuplicateComparisonDialog from "@/components/ceephysics/DuplicateComparisonDialog";
import QuestionLecturesDialog from "@/components/ceephysics/QuestionLecturesDialog";
import QuestionQadSetsDialog from "@/components/ceephysics/QuestionQadSetsDialog";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Unified Question Editor (QB-03, 2026-12-09): consolidates what was
// previously scattered across the QBank chapter row's inline edit,
// the separate Explanation Builder page, and two separate association
// dialogs, into one workspace with real tab navigation. Deliberately
// reuses every existing piece rather than rebuilding any of them --
// the Explanation tab below *is* the existing ExplanationBuilder
// component (same LaTeX/SVG/graph/interactive-component/depth-mode/
// faculty-approval machinery, unchanged), and Associations reuses the
// exact same dialogs the QBank chapter list already uses.

const QUESTION_TYPE_OPTIONS = [
  { value: "conceptual", label: "Conceptual" },
  { value: "recall", label: "Recall" },
  { value: "numerical", label: "Numerical" },
  { value: "image_based", label: "Image-based" },
  { value: "other", label: "Other" },
];
const DIFFICULTY_OPTIONS = [
  { value: "", label: "— Not classified —" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

function QuestionFieldsTab({ question, onSaved, setDirty }) {
  const [text, setText] = useState(question.text);
  const [options, setOptions] = useState(question.options.map((o) => ({ ...o })));
  const [correctIndex, setCorrectIndex] = useState(question.options.findIndex((o) => o.is_correct));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const changed =
      text !== question.text ||
      options.some((o, i) => o.text !== question.options[i]?.text) ||
      correctIndex !== question.options.findIndex((o) => o.is_correct);
    setDirty(changed);
  }, [text, options, correctIndex, question, setDirty]);

  function setOptionText(i, value) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? { ...o, text: value } : o)));
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch(`/admin/qbank/questions/${question.id}/`, {
        text,
        options: options.map((o, i) => ({ text: o.text, is_correct: i === correctIndex, order: i + 1 })),
      });
      setDirty(false);
      onSaved(updated);
    } catch (err) {
      setError(err.message || "Couldn't save -- check that all four options are filled in and distinct.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-semibold text-[var(--color-text-muted)]">Question statement</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="hm-input" />
      </label>
      {text && (
        <div className="hm-card flex flex-col gap-1 p-3 text-xs">
          <span className="font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            Preview (how students will see it)
          </span>
          <MixedMathText html={text} className="block text-sm text-[var(--color-text)]" />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">
          Answer options (exactly four, one correct)
        </span>
        {options.map((o, i) => (
          <div key={o.id ?? i} className="flex items-center gap-2">
            <input
              type="radio" name="correct" checked={correctIndex === i} onChange={() => setCorrectIndex(i)}
              aria-label={`Option ${String.fromCharCode(65 + i)} is correct`}
            />
            <span className="w-5 text-xs font-bold text-[var(--color-text-muted)]">{String.fromCharCode(65 + i)}</span>
            <input value={o.text} onChange={(e) => setOptionText(i, e.target.value)} className="hm-input flex-1" />
            {o.text && <MixedMathText html={o.text} className="w-40 shrink-0 text-xs text-[var(--color-text-muted)]" />}
          </div>
        ))}
      </div>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">
        {saving ? "Saving..." : "Save changes"}
      </button>
    </div>
  );
}

function ClassificationTab({ question, onSaved, setDirty }) {
  const [questionType, setQuestionType] = useState(question.question_type);
  const [difficulty, setDifficulty] = useState(question.difficulty || "");
  const [marks, setMarks] = useState(question.marks);
  const [negativeMarks, setNegativeMarks] = useState(question.negative_marks);
  const [year, setYear] = useState(question.year ?? "");
  const [isFreePreview, setIsFreePreview] = useState(question.is_free_preview);
  const [unifiedChapter, setUnifiedChapter] = useState(question.unified_chapter ?? "");
  const [unifiedChapters, setUnifiedChapters] = useState([]);
  const [topic, setTopic] = useState(question.topic ?? "");
  const [subtopic, setSubtopic] = useState(question.subtopic ?? "");
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [duplicates, setDuplicates] = useState(null);
  const [compareWith, setCompareWith] = useState(null);

  useEffect(() => {
    ceephysicsApi.get(`/admin/qbank/questions/${question.id}/duplicates/`).then(setDuplicates).catch(() => setDuplicates([]));
  }, [question.id]);

  useEffect(() => {
    // Unified-chapter assignment itself (Professional QBank UI/UX
    // Redesign, item 15, 2026-12-09): previously this tab only let an
    // ALREADY-mapped question's topic/subtopic be changed -- a
    // question with no unified_chapter at all (every "Unmapped
    // Questions" row) had no way to actually get mapped except the
    // offline reconcile_curriculum command. This fetches the real
    // curriculum chapter list once so one can be chosen here too.
    ceephysicsApi.get("/admin/content-chapters/").then(setUnifiedChapters).catch(() => setUnifiedChapters([]));
  }, []);

  function changeUnifiedChapter(value) {
    setUnifiedChapter(value);
    setTopic(""); // a topic from the old chapter is never valid under a new one
    setSubtopic("");
  }

  useEffect(() => {
    const request = unifiedChapter
      ? ceephysicsApi.get(`/admin/content-topics/?chapter=${unifiedChapter}`)
      : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [unifiedChapter]);

  useEffect(() => {
    const request = topic ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${topic}`) : Promise.resolve([]);
    request.then(setSubtopics).catch(() => setSubtopics([]));
  }, [topic]);

  useEffect(() => {
    const changed =
      questionType !== question.question_type ||
      difficulty !== (question.difficulty || "") ||
      String(marks) !== String(question.marks) ||
      String(negativeMarks) !== String(question.negative_marks) ||
      String(year) !== String(question.year ?? "") ||
      isFreePreview !== question.is_free_preview ||
      String(unifiedChapter) !== String(question.unified_chapter ?? "") ||
      String(topic) !== String(question.topic ?? "") ||
      String(subtopic) !== String(question.subtopic ?? "");
    setDirty(changed);
  }, [questionType, difficulty, marks, negativeMarks, year, isFreePreview, unifiedChapter, topic, subtopic, question, setDirty]);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch(`/admin/qbank/questions/${question.id}/`, {
        question_type: questionType, difficulty, marks, negative_marks: negativeMarks,
        year: year === "" ? null : Number(year), is_free_preview: isFreePreview,
        unified_chapter: unifiedChapter || null,
        topic: topic || null, subtopic: subtopic || null,
      });
      setDirty(false);
      onSaved(updated);
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  function changeTopic(value) {
    setTopic(value);
    setSubtopic(""); // a subtopic from the old topic is never valid under a new one
  }

  return (
    <div className="flex flex-col gap-3">
      {duplicates?.length > 0 && (
        <div className="hm-card flex flex-col gap-1 bg-brand-amber-light p-3 text-xs text-brand-amber">
          <p className="font-semibold">
            Possibly similar to {duplicates.length} other question(s) in this chapter -- for faculty review, not
            automatically merged or deleted:
          </p>
          <ul className="list-inside list-disc">
            {duplicates.map((d) => (
              <li key={d.question_id}>
                <Link href={`/ceephysics/qbank/questions/${d.question_id}`} className="underline">
                  #{d.question_id}
                </Link>{" "}
                ({d.match_type.replaceAll("_", " ")}): {d.text}{" "}
                <button type="button" onClick={() => setCompareWith(d.question_id)} className="font-semibold underline">
                  Compare side-by-side
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="hm-card flex flex-col gap-1 p-3 text-xs">
        <span className="font-semibold text-[var(--color-text-muted)]">Academic hierarchy (read-only here)</span>
        <span className="text-[var(--color-text)]">{question.subject_name} / {question.chapter_name}</span>
        {question.source_id && (
          <span className="text-[var(--color-text-muted)]">Source: {question.source_id} {question.source_topic ? `(${question.source_topic})` : ""}</span>
        )}
        <span className="text-[var(--color-text-muted)]">Last modified: {new Date(question.updated_at).toLocaleString()}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Question category</span>
          <select value={questionType} onChange={(e) => setQuestionType(e.target.value)} className="hm-input">
            {QUESTION_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Difficulty</span>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="hm-input">
            {DIFFICULTY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Marks</span>
          <input type="number" step="0.5" value={marks} onChange={(e) => setMarks(e.target.value)} className="hm-input" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Negative marks</span>
          <input type="number" step="0.5" value={negativeMarks} onChange={(e) => setNegativeMarks(e.target.value)} className="hm-input" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Exam year (if applicable)</span>
          <input type="number" value={year} onChange={(e) => setYear(e.target.value)} className="hm-input" />
        </label>
        <label className="mt-5 flex items-center gap-2 text-xs">
          <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
          <span className="font-semibold text-[var(--color-text-muted)]">Free sample (visible without a subscription)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Curriculum chapter</span>
          <select value={unifiedChapter} onChange={(e) => changeUnifiedChapter(e.target.value)} className="hm-input">
            <option value="">— Unmapped —</option>
            {unifiedChapters.map((c) => <option key={c.id} value={c.id}>{c.subject_name ? `${c.subject_name} / ${c.name}` : c.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Topic</span>
          <select value={topic} onChange={(e) => changeTopic(e.target.value)} disabled={!unifiedChapter} className="hm-input">
            <option value="">— No topic —</option>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Subtopic</span>
          <select value={subtopic} onChange={(e) => setSubtopic(e.target.value)} disabled={!topic} className="hm-input">
            <option value="">— No subtopic —</option>
            {subtopics.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      </div>
      {!unifiedChapter && (
        <p className="text-xs italic text-[var(--color-text-muted)]">
          This question isn&apos;t linked to the unified curriculum yet -- choose a curriculum chapter above to map it
          (or leave unmapped; it will keep showing up in the Overview&apos;s &quot;Unmapped questions&quot; view).
        </p>
      )}

      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">
        {saving ? "Saving..." : "Save changes"}
      </button>
      {compareWith && (
        <DuplicateComparisonDialog questionAId={question.id} questionBId={compareWith} onClose={() => setCompareWith(null)} />
      )}
    </div>
  );
}

function AssociationsTab({ question, onChanged }) {
  const [lecturesOpen, setLecturesOpen] = useState(false);
  const [qadSetsOpen, setQadSetsOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="hm-card flex flex-1 flex-col gap-2 p-4">
        <p className="text-sm font-semibold text-[var(--color-text)]">Lecture associations</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          Attached to {question.lecture_count} lecture{question.lecture_count === 1 ? "" : "s"}.
        </p>
        <button onClick={() => setLecturesOpen(true)} className="hm-btn-outline self-start text-xs">Manage lectures</button>
      </div>
      <div className="hm-card flex flex-1 flex-col gap-2 p-4">
        <p className="text-sm font-semibold text-[var(--color-text)]">QAD set associations</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          Attached to {question.qad_set_count} QAD set{question.qad_set_count === 1 ? "" : "s"}.
        </p>
        <button onClick={() => setQadSetsOpen(true)} className="hm-btn-outline self-start text-xs">Manage QAD sets</button>
      </div>
      {lecturesOpen && <QuestionLecturesDialog question={question} onClose={() => { setLecturesOpen(false); onChanged(); }} />}
      {qadSetsOpen && <QuestionQadSetsDialog question={question} onClose={() => { setQadSetsOpen(false); onChanged(); }} />}
    </div>
  );
}

function ReviewHistoryTab({ question, onChanged }) {
  const [history, setHistory] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    ceephysicsApi
      .get(`/admin/audit-log/?object_type=Question&object_id=${question.id}`)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [question.id]);

  async function togglePublish() {
    setSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch(`/admin/qbank/questions/${question.id}/`, { is_active: !question.is_active });
      onChanged(updated);
    } catch (err) {
      setError(err.message || "Couldn't update publication status.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="hm-card flex flex-wrap items-center gap-3 p-4">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${question.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
          {question.is_active ? "Published" : "Draft"}
        </span>
        <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--color-text-muted)]">
          {question.content_review_status === "faculty_approved" ? "Faculty-approved"
            : question.content_review_status === "ai_verified" ? "AI-verified" : "Content: draft"}
        </span>
        <button onClick={togglePublish} disabled={saving} className="hm-btn-outline text-xs">
          {question.is_active ? "Unpublish" : "Publish"}
        </button>
        <span className="text-xs text-[var(--color-text-muted)]">
          Faculty approval itself happens on the Explanation tab, where the content being approved is actually shown.
        </span>
      </div>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">Revision history</p>
        {history === null ? (
          <p className="text-xs text-[var(--color-text-muted)]">Loading...</p>
        ) : history.length === 0 ? (
          <p className="text-xs italic text-[var(--color-text-muted)]">No recorded changes yet for this question.</p>
        ) : (
          <div className="flex flex-col gap-1">
            {history.map((h) => (
              <div key={h.id} className="hm-card flex items-center justify-between px-3 py-2 text-xs">
                <span className="text-[var(--color-text)]">
                  {h.action.replaceAll("_", " ")}
                  {h.detail?.from_status && h.detail?.to_status ? ` (${h.detail.from_status} → ${h.detail.to_status})` : ""}
                </span>
                <span className="text-[var(--color-text-muted)]">{h.actor || "—"} · {new Date(h.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const TABS = [
  { key: "question", label: "Question" },
  { key: "explanation", label: "Explanation" },
  { key: "classification", label: "Classification" },
  { key: "associations", label: "Associations" },
  { key: "review", label: "Review & History" },
];

function UnifiedQuestionEditorContent() {
  const { questionId } = useParams();
  const [question, setQuestion] = useState(null);
  const [tab, setTab] = useState("question");
  const [dirty, setDirty] = useState(false);

  function load() {
    ceephysicsApi.get(`/admin/qbank/questions/${questionId}/`).then(setQuestion).catch(() => undefined);
  }

  useEffect(load, [questionId]);

  // Warn on tab-close/refresh/external navigation with unsaved Question/
  // Classification-tab edits. In-app Link navigation isn't intercepted
  // (Next's App Router has no router-level navigation-block hook) --
  // noted here rather than silently claimed as complete.
  useEffect(() => {
    function handler(e) {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function handleSaved(updated) {
    setQuestion(updated);
  }

  if (!question) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <p className="text-xs text-[var(--color-text-muted)]">
          <Link href="/ceephysics/qbank/overview" className="hover:text-brand-blue">QBank</Link>
          {" / "}
          <Link href={`/ceephysics/qbank/chapters/${question.chapter}`} className="hover:text-brand-blue">
            {question.subject_name} / {question.chapter_name}
          </Link>
        </p>
        <MixedMathText html={question.text} className="block text-sm font-bold text-[var(--color-text)]" />
      </div>

      <div className="flex gap-1 border-b border-[var(--color-border)]">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-2 text-xs font-semibold ${
              tab === t.key ? "border-b-2 border-brand-blue text-brand-blue" : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {t.label}
          </button>
        ))}
        {dirty && <span className="ml-auto self-center text-[10px] font-bold uppercase text-brand-amber">Unsaved changes</span>}
      </div>

      {tab === "question" && <QuestionFieldsTab question={question} onSaved={handleSaved} setDirty={setDirty} />}
      {tab === "explanation" && <ExplanationBuilder questionId={questionId} />}
      {tab === "classification" && <ClassificationTab question={question} onSaved={handleSaved} setDirty={setDirty} />}
      {tab === "associations" && <AssociationsTab question={question} onChanged={load} />}
      {tab === "review" && <ReviewHistoryTab question={question} onChanged={handleSaved} />}
    </div>
  );
}

export default function UnifiedQuestionEditorPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <UnifiedQuestionEditorContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
