"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import BulkImportMcq from "@/components/ceephysics/BulkImportMcq";

export default function CeePhysicsBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <BulkImportMcq destination="qbank" title="Bulk MCQ Upload" />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
