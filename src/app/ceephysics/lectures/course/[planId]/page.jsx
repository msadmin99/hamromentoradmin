"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import AcademicTree from "@/components/ceephysics/AcademicTree";
import CompactLectureList from "@/components/ceephysics/CompactLectureList";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Course-specific Lecture Management (AAM-04b): the academic hierarchy,
// read-only (no rename/reorder/delete -- that's Curriculum Management's
// job), with each chapter's body filtered to lectures already in this
// one package's scope_lectures. Both paid packages draw from the same
// shared "CEE Physics Curriculum" course tree (id looked up by
// programme='cee', not hardcoded).

function CoursePlanContent() {
  const { planId } = useParams();
  const [plan, setPlan] = useState(null);
  const [courseId, setCourseId] = useState(null);

  async function loadPlan() {
    const plans = await ceephysicsApi.get("/admin/plans/");
    setPlan(plans.find((p) => String(p.id) === String(planId)) || null);
  }

  useEffect(() => {
    loadPlan();
    ceephysicsApi.get("/admin/courses/").then((courses) => {
      setCourseId((courses.find((c) => c.programme === "cee") || courses[0])?.id || null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  if (!plan || !courseId) {
    return <div className="p-6"><p className="text-sm text-[var(--color-text-muted)]">Loading…</p></div>;
  }

  return (
    <div className="flex h-[calc(100vh-56px)] flex-col">
      <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <Link href="/ceephysics/lectures" className="text-sm text-brand-blue">← Courses</Link>
        <h1 className="text-lg font-bold text-[var(--color-text)]">{plan.name}</h1>
        <span className="text-xs text-[var(--color-text-muted)]">{(plan.scope_lectures || []).length} lecture(s) in this package</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-surface-muted)]">
        <AcademicTree
          courseId={courseId}
          readOnly
          renderChapterBody={(chapter, helpers) => (
            <CompactLectureList chapter={chapter} plan={plan} onPlanChanged={loadPlan} {...helpers} />
          )}
        />
      </div>
    </div>
  );
}

export default function CeePhysicsCoursePlanPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <CoursePlanContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
