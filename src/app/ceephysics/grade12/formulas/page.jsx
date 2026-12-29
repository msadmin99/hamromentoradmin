"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import AcademicContentManager from "@/components/ceephysics/AcademicContentManager";

export default function CeePhysicsGrade12FormulasPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <AcademicContentManager slug="formulas" />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
