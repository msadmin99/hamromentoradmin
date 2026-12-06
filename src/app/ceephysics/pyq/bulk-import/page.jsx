"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import BulkImportMcq from "@/components/ceephysics/BulkImportMcq";

export default function CeePhysicsPyqBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <BulkImportMcq destination="pyq" title="Bulk Upload PYQ Papers" />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
