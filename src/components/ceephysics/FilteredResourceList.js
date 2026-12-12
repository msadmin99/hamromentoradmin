"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Resource drawer (redesigned 2026-12-07): the exact same data/logic
// the old 3-panel page's RightPanel used (lecture count + real tagged
// QBank questions/QAD sets + PYQ/Grade-XII links), lifted verbatim and
// rendered as a toggleable inline drawer instead of a permanently
// fixed third column -- see CurriculumManager.js.
const FILTER_PARAM = { chapter: "unified_chapter", topic: "topic", subtopic: "subtopic" };

export default function FilteredResourceList({ kind, node }) {
  const [questions, setQuestions] = useState(null);
  const [sets, setSets] = useState(null);
  const filterKey = FILTER_PARAM[kind];
  const lectureCount = node.lecture_count ?? 0;

  useEffect(() => {
    if (!filterKey) {
      setQuestions([]);
      setSets([]);
      return;
    }
    setQuestions(null);
    setSets(null);
    ceephysicsApi.get(`/admin/qbank/questions/?${filterKey}=${node.id}`).then(setQuestions).catch(() => setQuestions([]));
    ceephysicsApi.get(`/admin/qad/sets/?${filterKey}=${node.id}`).then(setSets).catch(() => setSets([]));
  }, [kind, node.id, filterKey]);

  return (
    <div className="flex flex-col gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3">
      <div className="hm-card flex items-center justify-between p-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">Lectures &amp; notes</p>
          <p className="text-xs text-[var(--color-text-muted)]">{lectureCount} lecture(s)</p>
        </div>
        {kind === "chapter" ? (
          <Link href={`/ceephysics/lectures?chapter=${node.id}`} className="hm-btn-outline text-xs">
            Manage →
          </Link>
        ) : (
          <Link href="/ceephysics/lectures" className="hm-btn-outline text-xs">
            Courses →
          </Link>
        )}
      </div>

      {filterKey ? (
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
                  <Link
                    key={q.id}
                    href={q.chapter ? `/ceephysics/qbank/chapters/${q.chapter}` : "/ceephysics/qbank/overview"}
                    className="flex items-center justify-between rounded-lg px-2 py-1 text-xs hover:bg-white"
                  >
                    <span className="truncate">{q.text}</span>
                    <span className="flex-none text-brand-blue">{q.chapter_name || "—"} →</span>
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
                  <Link
                    key={s.id}
                    href="/ceephysics/qad"
                    className="flex items-center justify-between rounded-lg px-2 py-1 text-xs hover:bg-white"
                  >
                    <span className="truncate">{s.title}</span>
                    <span className="flex-none text-brand-blue">Open →</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="text-xs text-[var(--color-text-muted)]">
          Select a chapter, topic or subtopic to see its exact tagged questions/sets here (Subjects and Units only show
          aggregate counts).
        </p>
      )}

      <div className="hm-card p-3">
        <p className="text-sm font-semibold text-[var(--color-text)]">Physics PYQs</p>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          PYQs are organized by exam board &amp; year, not by chapter -- there&apos;s no direct link from this node.
        </p>
        <Link href="/ceephysics/pyq" className="hm-btn-outline mt-2 inline-block text-xs">
          Open PYQs →
        </Link>
      </div>

      <div className="hm-card p-3">
        <p className="text-sm font-semibold text-[var(--color-text)]">Grade-XII module</p>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          Grade-XII has its own separate course/curriculum tree (architecturally distinct for now) -- switch the course
          selector above to manage it, or open its dedicated screen.
        </p>
        <Link href="/ceephysics/grade12" className="hm-btn-outline mt-2 inline-block text-xs">
          Open Grade-XII →
        </Link>
      </div>
    </div>
  );
}
