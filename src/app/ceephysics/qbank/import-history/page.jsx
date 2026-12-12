"use client";

import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import QbankNav from "@/components/ceephysics/QbankNav";
import QbankImportHistoryPanel from "@/components/ceephysics/QbankImportHistoryPanel";

function ImportHistoryContent() {
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <QbankNav />
      <h1 className="text-lg font-bold text-[var(--color-text)]">Import History</h1>
      <QbankImportHistoryPanel />
    </div>
  );
}

export default function QbankImportHistoryPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <ImportHistoryContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
