"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import AcademicContentManager from "@/components/ceephysics/AcademicContentManager";

export default function CeePhysicsGrade12QAPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <AcademicContentManager slug="concept-questions" />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
