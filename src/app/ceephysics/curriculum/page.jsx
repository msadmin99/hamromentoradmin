"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import CurriculumManager from "@/components/ceephysics/CurriculumManager";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Curriculum Management (CP-06/07, redesigned 2026-12-07 -- corrective
// direction, owner rejected the previous 3-panel tree/edit-form/
// resources layout): adopts DrGutka's own Subjects module as the
// design/interaction reference (inline-editable expandable card
// blocks) via CurriculumManager, extended for the deeper 5-level
// Subject->Unit->Chapter->Topic->Subtopic hierarchy and the
// curriculum-provenance metadata DrGutka's module has no equivalent
// of. Zero backend change -- every endpoint/payload here is identical
// to before.

function CurriculumContent() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(null);

  useEffect(() => {
    ceephysicsApi.get("/admin/courses/").then((data) => {
      setCourses(data);
      if (data.length > 0) setCourseId(data[0].id);
    });
  }, []);

  return (
    // WEB-CP19K: single-scroll-container rewrite, see course/[planId] page.
    <div>
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Curriculum Management</h1>
        <select value={courseId || ""} onChange={(e) => setCourseId(Number(e.target.value))} className="hm-input w-auto text-xs">
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="bg-[var(--color-surface-muted)]">
        {courseId ? (
          <CurriculumManager courseId={courseId} />
        ) : (
          <div className="flex items-center justify-center p-8">
            <p className="text-sm text-[var(--color-text-muted)]">Loading courses…</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CeePhysicsCurriculumPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <CurriculumContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
