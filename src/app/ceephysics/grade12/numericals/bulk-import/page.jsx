"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import NumericalBulkImport from "@/components/ceephysics/NumericalBulkImport";

export default function CeePhysicsGrade12NumericalsBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <NumericalBulkImport />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
