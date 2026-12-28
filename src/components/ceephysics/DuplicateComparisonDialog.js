"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import { ExplanationBlockPreview } from "@/components/ceephysics/ExplanationPreview";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { diffWords, isSameText, summarizeDifferences } from "@/lib/textDiff";

// Side-by-side duplicate comparison (item 14, Professional QBank
// UI/UX Redesign, 2026-12-09): previously a possible-duplicate was
// only ever a named/linked candidate in an inline callout -- faculty
// had to open a second tab and compare by memory. This renders both
// questions' statement/options/explanation next to each other so the
// actual comparison can happen on one screen. Still purely
// informational: it never merges, deletes, or otherwise changes
// either question (the owner's own standing "never auto-merge/
// delete" instruction) -- it's a read lens over existing data.

function QuestionColumn({ question }) {
  if (!question) return <p className="text-xs text-[var(--color-text-muted)]">Loading...</p>;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[var(--color-text-muted)]">
          {question.id ? `#${question.id}` : "Pending import (not yet saved)"}
        </span>
        {question.id && (
          <Link href={`/ceephysics/qbank/questions/${question.id}`} className="text-xs font-semibold text-brand-blue">
            Open editor →
          </Link>
        )}
      </div>
      <MixedMathText html={question.text} className="block text-sm font-medium text-[var(--color-text)]" />
      <div className="flex flex-col gap-1">
        {question.options.map((o) => (
          <p key={o.id} className={`flex items-start gap-1 text-xs ${o.is_correct ? "font-semibold text-brand-green" : "text-[var(--color-text-muted)]"}`}>
            <span>{o.is_correct ? "✓" : "—"}</span>
            <MixedMathText html={o.text} />
          </p>
        ))}
      </div>
      <div className="flex flex-col gap-2 rounded-lg border border-[var(--color-border)] p-2">
        {(question.explanation_blocks || []).length === 0 ? (
          question.explanation ? (
            <MixedMathText html={question.explanation} className="block text-xs text-[var(--color-text)]" />
          ) : (
            <p className="text-xs italic text-[var(--color-text-muted)]">No explanation authored yet.</p>
          )
        ) : (
          question.explanation_blocks.map((block) => <ExplanationBlockPreview key={block.id} block={block} />)
        )}
      </div>
    </div>
  );
}

// QB-DUP Phase 1: "Compare: existing and new question side by side, with
// differences marked." The two blocks below are the "marked" half -- a
// field-level summary of what differs, and a word-level diff of the
// statement. See src/lib/textDiff.js for why the marking is rendered in
// its own strip rather than injected into the original HTML.

function DifferenceSummary({ questionA, questionB }) {
  if (!questionA || !questionB) return null;
  const differences = summarizeDifferences(questionA, questionB);

  if (differences.length === 0) {
    return (
      <p className="rounded-lg bg-brand-red-light px-3 py-2 text-xs font-semibold text-brand-red">
        These two are identical in statement, options, correct answer and explanation.
      </p>
    );
  }
  return (
    <div className="rounded-lg bg-brand-amber-light px-3 py-2 text-xs text-brand-amber">
      <p className="font-semibold">{differences.length} difference(s):</p>
      <ul className="mt-1 list-inside list-disc">
        {differences.map((d) => (
          <li key={d.field}>
            {d.field}
            {d.kind === "reordered" && " — same options, different order"}
            {d.kind === "changed" && d.count ? ` — ${d.count} option(s) differ` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DiffLine({ label, tokens }) {
  return (
    <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
      <span className="font-semibold">{label}: </span>
      {tokens.length === 0 && <span className="italic">(empty)</span>}
      {tokens.map((token, i) => (
        <span
          key={`${token.text}-${i}`}
          className={token.changed ? "rounded bg-brand-amber-light px-0.5 font-semibold text-brand-amber" : ""}
        >
          {token.text}{" "}
        </span>
      ))}
    </p>
  );
}

function StatementDiff({ questionA, questionB }) {
  if (!questionA || !questionB) return null;
  if (isSameText(questionA.text, questionB.text)) return null;
  const { left, right } = diffWords(questionA.text, questionB.text);
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-[var(--color-border)] p-3">
      <p className="text-xs font-bold text-[var(--color-text)]">Statement differences</p>
      <DiffLine label="Left" tokens={left} />
      <DiffLine label="Right" tokens={right} />
      <p className="text-[10px] italic text-[var(--color-text-muted)]">
        Compared as plain text — formatting and LaTeX markup are ignored here.
      </p>
    </div>
  );
}

export default function DuplicateComparisonDialog({ questionAId, questionAInline, questionBId, onClose }) {
  const [questionA, setQuestionA] = useState(questionAInline || null);
  const [questionB, setQuestionB] = useState(null);

  useEffect(() => {
    if (questionAInline) return; // already have it (e.g. a not-yet-saved bulk-import row) -- no fetch needed
    ceephysicsApi.get(`/admin/qbank/questions/${questionAId}/`).then(setQuestionA).catch(() => undefined);
  }, [questionAId, questionAInline]);

  useEffect(() => {
    ceephysicsApi.get(`/admin/qbank/questions/${questionBId}/`).then(setQuestionB).catch(() => undefined);
  }, [questionBId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="hm-card flex max-h-[85vh] w-full max-w-4xl flex-col gap-3 overflow-y-auto p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-[var(--color-text)]">Compare possibly duplicate questions</p>
          <button type="button" onClick={onClose} className="hm-btn-outline text-xs">Close</button>
        </div>
        <p className="text-xs text-[var(--color-text-muted)]">
          Informational only -- nothing here merges, deletes, or changes either question. Decide and act from each
          question&apos;s own editor if needed.
        </p>
        <DifferenceSummary questionA={questionA} questionB={questionB} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <QuestionColumn question={questionA} />
          <QuestionColumn question={questionB} />
        </div>
        <StatementDiff questionA={questionA} questionB={questionB} />
      </div>
    </div>
  );
}
