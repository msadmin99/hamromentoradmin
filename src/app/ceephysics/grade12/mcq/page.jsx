"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// G12-CP04 (section F): reuses the existing QBank Question Library,
// editor, Explanation Builder and Bulk Import Centre entirely -- this
// is a Grade-XII-scoped entry point into it (chapter.grade_classification
// === 'xii', the canonical signal, via the new admin filter), never a
// duplicate question-management system. Every chapter link below goes
// straight to the existing, unmodified /ceephysics/qbank/chapters/[id]
// editor, which already has four-option enforcement, the free-sample
// toggle and duplicate detection.

function GradeXiiMcqContent() {
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ceephysicsApi.get("/admin/qbank/chapters/?grade_classification=xii").then(setChapters).finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Grade-XII Physics</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII MCQ Practice</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        Every QBank chapter tagged Grade XII. Open one to create/edit questions, mark free samples,
        and run duplicate checks -- the exact same editor the main CEE QBank uses.
      </p>
      <Link href="/ceephysics/qbank/bulk-import" className="hm-btn-outline self-start text-xs">Bulk upload MCQs</Link>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : chapters.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          No QBank chapter is tagged grade_classification=&apos;xii&apos; yet. Open a chapter in QBank
          and set it there, or run catalog&apos;s reconcile_curriculum command to find candidate matches.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {chapters.map((c) => (
            <Link
              key={c.id} href={`/ceephysics/qbank/chapters/${c.id}`}
              className="hm-card flex items-center justify-between p-4 hover:bg-[var(--color-surface-muted)]"
            >
              <span className="text-sm font-semibold text-[var(--color-text)]">{c.subject_name} › {c.name}</span>
              <span className="text-xs text-brand-blue">Manage questions →</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsGrade12McqPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <GradeXiiMcqContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
