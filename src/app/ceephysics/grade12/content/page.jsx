"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// G12-CP04 (section B): reuses the existing Curriculum Management/
// Lecture Builder entirely -- this page is just a Grade-XII-filtered
// entry point into it (chapter.grade_classification === 'xii', the
// canonical signal), never a second content-management system. Chapter
// links below go to the Shared Lecture Library (AAM-04b), the current
// read-only Lecture Builder entry point, since the older chapter-ID-
// keyed /ceephysics/content/chapters/[id] route no longer exists.

function GradeXiiContent() {
  const [units, setUnits] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [courses, setCourses] = useState([]);
  const [chaptersByUnit, setChaptersByUnit] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/courses/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ]).then(([allUnits, allSubjects, allCourses, allChapters]) => {
      const xiiUnits = allUnits.filter((u) => u.grade_classification === "xii");
      setUnits(xiiUnits);
      setSubjects(allSubjects);
      setCourses(allCourses);
      const byUnit = {};
      for (const chapter of allChapters) {
        if (!byUnit[chapter.unit]) byUnit[chapter.unit] = [];
        byUnit[chapter.unit].push(chapter);
      }
      setChaptersByUnit(byUnit);
    }).finally(() => setLoading(false));
  }, []);

  const subjectById = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const courseById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);

  if (loading) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Grade-XII Physics</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII Academic Content & Lectures</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        Every unit tagged Grade XII, across the shared curriculum tree. Open a chapter to manage its
        lectures (video, thumbnail, notes, MCQ assignment, publication) in the existing Lecture
        Builder -- unchanged from the main CEE catalog&apos;s own.
      </p>
      <Link href="/ceephysics/curriculum" className="hm-btn-outline self-start text-xs">
        Tag another unit as Grade XII (Curriculum Management)
      </Link>

      {units.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          No unit is tagged grade_classification=&apos;xii&apos; yet. Open a unit in Curriculum
          Management and set its Grade classification there.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {units.map((unit) => {
            const subject = subjectById[unit.subject];
            const course = subject ? courseById[subject.course] : null;
            const chapters = (chaptersByUnit[unit.id] || []).slice().sort((a, b) => a.order - b.order);
            return (
              <div key={unit.id} className="hm-card p-4">
                <p className="text-sm font-semibold text-[var(--color-text)]">
                  {[course?.name, subject?.name, unit.name].filter(Boolean).join(" › ")}
                </p>
                {chapters.length === 0 ? (
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">No chapters yet.</p>
                ) : (
                  <div className="mt-2 flex flex-col gap-1">
                    {chapters.map((c) => (
                      <Link
                        key={c.id} href="/ceephysics/lectures/library"
                        className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                      >
                        <span>{c.name}</span>
                        <span className="text-xs text-brand-blue">Manage lectures →</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsGrade12ContentPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <GradeXiiContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
