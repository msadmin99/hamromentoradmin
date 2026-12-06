"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import BulkImportMcq from "@/components/ceephysics/BulkImportMcq";

// Generic bulk-import entry point for the two destinations that only
// exist as specific rows an admin is already looking at (a Lecture, a
// QAD set) -- CP-21, 2026-12-06. QBank/PYQ keep their own dedicated
// pages (qbank/bulk-import, pyq/bulk-import) since those don't need a
// container id from the URL; this route is what their own "Bulk upload
// MCQs" links point at, with ?destination=lecture&container_id=<id> or
// ?destination=qad&container_id=<id>.
const TITLES = {
  lecture: "Bulk MCQ Upload — Lecture",
  qad: "Bulk MCQ Upload — QAD Set",
};

function BulkImportFromParams() {
  const params = useSearchParams();
  const destination = params.get("destination");
  const containerId = params.get("container_id");
  const label = params.get("label");

  if (!destination || !containerId) {
    return (
      <div className="p-6 text-sm text-brand-red">
        Missing destination/container_id -- open this page from a lecture's or QAD set's own
        "Bulk upload MCQs" link.
      </div>
    );
  }

  return (
    <BulkImportMcq
      destination={destination}
      containerId={Number(containerId)}
      containerLabel={label || undefined}
      title={TITLES[destination] || "Bulk MCQ Upload"}
    />
  );
}

export default function CeePhysicsGenericBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <BulkImportFromParams />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
