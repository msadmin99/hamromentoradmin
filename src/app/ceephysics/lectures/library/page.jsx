"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import AcademicTree from "@/components/ceephysics/AcademicTree";
import CompactLectureList from "@/components/ceephysics/CompactLectureList";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Shared Lecture Library (AAM-04b): every lecture, any course, no plan
// filter -- the place to manage Grade-XII lectures (which have no
// scope_lectures concept, Grade-XII is free) and anything outside both
// paid packages. Read-only tree, same as the course-scoped view.

function LibraryContent() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(null);

  useEffect(() => {
    ceephysicsApi.get("/admin/courses/").then((data) => {
      setCourses(data);
      setCourseId(data[0]?.id || null);
    });
  }, []);

  return (
    <div className="flex h-[calc(100vh-56px)] flex-col">
      <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <Link href="/ceephysics/lectures" className="text-sm text-brand-blue">← Courses</Link>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Shared Lecture Library</h1>
        <select value={courseId || ""} onChange={(e) => setCourseId(Number(e.target.value))} className="hm-input w-auto text-xs">
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-surface-muted)]">
        {courseId && (
          <AcademicTree
            courseId={courseId}
            readOnly
            renderChapterBody={(chapter, helpers) => <CompactLectureList chapter={chapter} {...helpers} />}
          />
        )}
      </div>
    </div>
  );
}

export default function CeePhysicsLectureLibraryPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <LibraryContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
