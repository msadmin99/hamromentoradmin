"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Lecture & Course Management landing page, design correction v2.0
// (AAM-04b, 2026-12-08): course-first, not a raw curriculum tree --
// two cards for the two real paid packages (SubscriptionPlan.scope_lectures,
// already-built, reused as-is), plus the Shared Lecture Library (for
// Grade-XII and anything outside both packages) and the Video Upload &
// Processing Manager. No new backend endpoint: counts are computed
// client-side from /admin/plans/ + /admin/lectures/, both already real.

function CourseCard({ plan, lectures }) {
  const scoped = lectures.filter((l) => (plan.scope_lectures || []).includes(l.id));
  const published = scoped.filter((l) => l.status === "published").length;
  const draft = scoped.length - published;
  const notes = scoped.reduce((sum, l) => sum + (l.notes || []).length, 0);
  const mcqs = scoped.reduce((sum, l) => sum + (l.question_count || 0), 0);

  return (
    <div className="hm-card flex flex-col gap-3 p-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-brand-blue">{plan.package_type === "crash" ? "Crash Course" : "Complete Physics"}</p>
        <p className="text-lg font-bold text-[var(--color-text)]">{plan.name}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 text-center">
        <div>
          <p className="text-xl font-bold text-[var(--color-text)]">{scoped.length}</p>
          <p className="text-[10px] text-[var(--color-text-muted)]">Lectures</p>
        </div>
        <div>
          <p className="text-xl font-bold text-[var(--color-text)]">{published} / {draft}</p>
          <p className="text-[10px] text-[var(--color-text-muted)]">Published / Draft</p>
        </div>
        <div>
          <p className="text-xl font-bold text-[var(--color-text)]">{notes}</p>
          <p className="text-[10px] text-[var(--color-text-muted)]">PDF notes</p>
        </div>
        <div>
          <p className="text-xl font-bold text-[var(--color-text)]">{mcqs}</p>
          <p className="text-[10px] text-[var(--color-text-muted)]">MCQs</p>
        </div>
      </div>
      <Link href={`/ceephysics/lectures/course/${plan.id}`} className="hm-btn-primary text-center text-xs">
        Manage {plan.name} →
      </Link>
    </div>
  );
}

function LecturesLandingContent() {
  const [plans, setPlans] = useState(null);
  const [lectures, setLectures] = useState([]);

  useEffect(() => {
    Promise.all([ceephysicsApi.get("/admin/plans/"), ceephysicsApi.get("/admin/lectures/")]).then(([p, l]) => {
      setPlans(p);
      setLectures(l);
    });
  }, []);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Lecture &amp; Course Management</h1>
        <p className="text-sm text-[var(--color-text-muted)]">Prepare recorded lectures for the two paid packages, or browse everything.</p>
      </div>

      {plans === null ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {plans.map((plan) => <CourseCard key={plan.id} plan={plan} lectures={lectures} />)}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/ceephysics/lectures/library" className="hm-btn-outline text-sm">📚 Shared Lecture Library</Link>
        <Link href="/ceephysics/lectures/live-classes" className="hm-btn-outline text-sm">📅 Live Classes</Link>
        <Link href="/ceephysics/lectures/jobs" className="hm-btn-outline text-sm">🎬 Video Upload &amp; Processing Manager</Link>
        <Link href="/ceephysics/plans" className="hm-btn-outline text-sm">Manage packages in full →</Link>
      </div>
    </div>
  );
}

export default function CeePhysicsLecturesPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <LecturesLandingContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
