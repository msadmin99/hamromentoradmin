"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Unified question creation (Additional Screenshot-Based Corrections,
// 2026-12-09): replaces the chapter page's permanently-displayed
// inline "New Question" form. Creation now opens here (destination
// pre-filled via ?chapter=), and on success hands off straight into
// the Unified Editor for Explanation/Classification/Associations --
// one creation path, not a second, lesser one living only on the
// chapter page. Deliberately does NOT auto-preselect a correct option
// (the chapter page's old form defaulted to option A, so a question
// could be created with a "correct" answer nobody actually chose) --
// the backend's own real validation (exactly one correct, exactly
// four distinct non-blank options) already exists and is unchanged;
// this just surfaces that same thing as inline feedback before submit
// instead of only as a 400 after.

const DIFFICULTY_OPTIONS = [
  { value: "", label: "— Not classified —" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

function NewQuestionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const presetChapterId = searchParams.get("chapter");

  const [chapterId, setChapterId] = useState(presetChapterId || "");
  const [chapters, setChapters] = useState([]);
  const [text, setText] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState(null);
  const [explanation, setExplanation] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [error, setError] = useState("");
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (presetChapterId) return;
    ceephysicsApi.get("/admin/qbank/chapters/").then(setChapters).catch(() => undefined);
  }, [presetChapterId]);

  function setOptionText(i, value) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? value : o)));
  }

  function validate() {
    if (!chapterId) return "Select a chapter.";
    if (!text.trim()) return "A question statement is required.";
    if (options.some((o) => !o.trim())) return "All four options must be filled in.";
    const normalized = options.map((o) => o.trim().toLowerCase());
    if (new Set(normalized).size !== 4) return "Options must all be distinct.";
    if (correctIndex === null) return "Select which option is correct.";
    return "";
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const created = await ceephysicsApi.post("/admin/qbank/questions/", {
        chapter: chapterId, text, explanation, difficulty,
        options: options.map((optText, i) => ({ text: optText, is_correct: i === correctIndex })),
      });
      if (created.possible_duplicates?.length) {
        setDuplicateWarning(created.possible_duplicates);
        setTimeout(() => router.push(`/ceephysics/qbank/questions/${created.id}`), 1200);
      } else {
        router.push(`/ceephysics/qbank/questions/${created.id}`);
      }
    } catch (err) {
      setError(err.message || "Couldn't create the question.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 sm:p-6">
      <div>
        <p className="text-xs text-[var(--color-text-muted)]">
          <Link href="/ceephysics/qbank/overview" className="hover:text-brand-blue">QBank</Link>
          {presetChapterId && <> / <Link href={`/ceephysics/qbank/chapters/${presetChapterId}`} className="hover:text-brand-blue">Chapter</Link></>}
          {" "}/ New question
        </p>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Create question</h1>
      </div>

      <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
        {!presetChapterId && (
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Chapter</span>
            <select required value={chapterId} onChange={(e) => setChapterId(e.target.value)} className="hm-input w-auto">
              <option value="">Select a chapter...</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.subject_name} / {c.name}</option>)}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Question statement</span>
          <textarea required value={text} onChange={(e) => setText(e.target.value)} rows={3} className="hm-input" />
        </label>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-[var(--color-text-muted)]">Answer options -- select the correct one</span>
          {options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio" name="correct" checked={correctIndex === i} onChange={() => setCorrectIndex(i)}
                aria-label={`Option ${String.fromCharCode(65 + i)} is correct`}
              />
              <span className="w-5 text-xs font-bold text-[var(--color-text-muted)]">{String.fromCharCode(65 + i)}</span>
              <input required value={opt} onChange={(e) => setOptionText(i, e.target.value)} placeholder={`Option ${String.fromCharCode(65 + i)}`} className="hm-input flex-1" />
            </div>
          ))}
          {correctIndex === null && (
            <p className="text-xs text-[var(--color-text-muted)]">No option is marked correct yet -- select one above.</p>
          )}
        </div>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Explanation (optional -- full authoring happens after creation)</span>
          <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={2} className="hm-input" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Difficulty</span>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="hm-input w-auto">
            {DIFFICULTY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        {error && <p className="text-xs text-brand-red">{error}</p>}
        {duplicateWarning && (
          <p className="text-xs text-amber-600">
            Created -- but {duplicateWarning.length} possible duplicate(s) were found. Opening the editor to review...
          </p>
        )}
        <div className="flex items-center gap-2">
          <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">
            {submitting ? "Creating..." : "Create question (unpublished)"}
          </button>
          <Link href={presetChapterId ? `/ceephysics/qbank/chapters/${presetChapterId}` : "/ceephysics/qbank/library"} className="hm-btn-outline text-xs">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function NewQuestionPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <NewQuestionContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
