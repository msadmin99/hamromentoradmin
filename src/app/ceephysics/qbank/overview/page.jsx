"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import QbankNav from "@/components/ceephysics/QbankNav";
import QbankOverviewPanel from "@/components/ceephysics/QbankOverviewPanel";

// Unified QBank navigation, Section 1 (2026-12-09): Overview is now
// its own route (was a tab buried inside the old /ceephysics/qbank
// page) so the same persistent QbankNav bar renders identically on
// every QBank page, matching the Question Library/Review Queue/Bulk
// Import/Import History pages already built this way.

function OverviewContent() {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <QbankNav />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-[var(--color-text)]">QBank Overview</h1>
        <div className="flex gap-2">
          <Link href="/ceephysics/qbank/chapters" className="hm-btn-outline text-xs">Browse chapters</Link>
          <Link href="/ceephysics/qbank/library?unified_chapter=none" className="hm-btn-outline text-xs">Unmapped questions</Link>
        </div>
      </div>
      <QbankOverviewPanel onViewHistory={() => router.push("/ceephysics/qbank/import-history")} />
    </div>
  );
}

export default function QbankOverviewPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <OverviewContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
