"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import AcademicBulkImport from "@/components/ceephysics/AcademicBulkImport";

export default function CeePhysicsGrade12DerivationsBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <AcademicBulkImport slug="derivations" />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
