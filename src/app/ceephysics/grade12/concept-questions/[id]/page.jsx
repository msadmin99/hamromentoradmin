"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import AcademicDetailEditor from "@/components/ceephysics/AcademicDetailEditor";

// G12-WP1A: the editor itself is shared -- see AcademicDetailEditor.
// This file exists only to give the route its kind.
export default function CeePhysicsGrade12ConceptQuestionDetailPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <AcademicDetailEditor kindSlug="concept-questions" />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
