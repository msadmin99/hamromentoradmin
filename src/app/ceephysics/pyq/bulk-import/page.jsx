"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import BulkImportMcq from "@/components/ceephysics/BulkImportMcq";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Mirrors qbank/bulk-import/page.jsx's own container picker (AAM-PYQ-01):
// a ZIP/JSON/.docx upload always needs a container_id (here, an
// ExamYear), which this page previously had no way to supply at all --
// only the legacy per-row CSV mode (its own exam_board/exam_year
// columns) worked. An optional ?container_id=<exam year id>&label=...
// pre-fills it (from an exam year's own "Bulk upload questions for this
// year" link); arriving without one (the global "Bulk upload PYQ
// papers" entry point) shows a real Exam board -> Exam year picker.
function PyqBulkImportContent() {
  const params = useSearchParams();
  const urlContainerId = params.get("container_id");
  const urlLabel = params.get("label");

  const [boards, setBoards] = useState([]);
  const [years, setYears] = useState([]);
  const [boardId, setBoardId] = useState("");
  const [yearId, setYearId] = useState(urlContainerId || "");

  useEffect(() => {
    if (urlContainerId) return; // already resolved via the URL -- no picker needed
    ceephysicsApi.get("/admin/pyq/boards/").then(setBoards).catch(() => undefined);
  }, [urlContainerId]);

  useEffect(() => {
    const request = boardId ? ceephysicsApi.get(`/admin/pyq/years/?exam_board=${boardId}`) : Promise.resolve([]);
    request.then(setYears).catch(() => setYears([]));
  }, [boardId]);

  const pickedYear = years.find((y) => String(y.id) === String(yearId));
  const containerLabel = urlLabel || (pickedYear ? `${pickedYear.exam_board_name} ${pickedYear.year}` : undefined);

  return (
    <>
      {!urlContainerId && (
        <div className="mx-4 mt-4 mb-2 hm-card flex flex-wrap items-end gap-2 p-3 sm:mx-6">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Academic destination (optional for CSV)</span>
            <select value={boardId} onChange={(e) => { setBoardId(e.target.value); setYearId(""); }} className="hm-input w-auto">
              <option value="">— Choose exam board —</option>
              {boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Exam year</span>
            <select value={yearId} onChange={(e) => setYearId(e.target.value)} disabled={!boardId} className="hm-input w-auto">
              <option value="">— Choose year —</option>
              {years.map((y) => <option key={y.id} value={y.id}>{y.year}</option>)}
            </select>
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            Required for ZIP/JSON/.docx uploads. A plain CSV with its own exam_board/exam_year columns can skip this.
          </p>
        </div>
      )}

      <BulkImportMcq
        key={yearId || "no-year"}
        destination="pyq"
        title="Bulk Upload PYQ Papers"
        containerId={yearId ? Number(yearId) : undefined}
        containerLabel={containerLabel}
      />
    </>
  );
}

export default function CeePhysicsPyqBulkImportPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <PyqBulkImportContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
