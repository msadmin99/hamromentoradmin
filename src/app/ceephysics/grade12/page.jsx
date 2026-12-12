"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import AcademicTree from "@/components/ceephysics/AcademicTree";
import CompactLectureList from "@/components/ceephysics/CompactLectureList";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// v2.1 §7: Grade-XII is a restored, permanent, always-free module --
// free after registration or login, never commercially packaged, never
// divided into Complete Physics/Crash Course, no annual batches. This
// page is the module's own settings/overview (the live enable toggle +
// admin audit trail), same shape as CEE Prep's reference grade12/page.jsx.
function EnableToggle() {
  const [settings, setSettings] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function load() {
    ceephysicsApi.get("/admin/grade12/settings/").then(setSettings);
  }

  useEffect(load, []);

  async function toggle() {
    if (!settings || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch("/admin/grade12/settings/", {
        grade_xii_enabled: !settings.grade_xii_enabled,
      });
      setSettings(updated);
    } catch (err) {
      setError(err.message || "Couldn't update this setting.");
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="hm-card flex items-center justify-between p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">Grade-XII module</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          {settings.grade_xii_enabled
            ? "Enabled — the free Grade-XII tab and its APIs are live for students."
            : "Disabled — every /api/grade12/... endpoint returns 404; the mobile tab shows no content."}
        </p>
        {error && <p className="mt-1 text-xs text-brand-red">{error}</p>}
      </div>
      <button
        onClick={toggle}
        disabled={busy}
        className={settings.grade_xii_enabled ? "hm-btn-outline text-xs" : "hm-btn-primary text-xs"}
      >
        {busy ? "Saving..." : settings.grade_xii_enabled ? "Disable" : "Enable"}
      </button>
    </div>
  );
}

function AuditLog() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ceephysicsApi.get("/admin/audit-log/").then(setEntries).finally(() => setLoading(false));
  }, []);

  return (
    <div className="hm-card p-4">
      <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">Recent academic-content admin activity</p>
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : entries.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No admin actions logged yet.</p>
      ) : (
        <div className="flex flex-col divide-y divide-[var(--color-border)]">
          {entries.slice(0, 30).map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-3 py-2 text-xs">
              <div>
                <span className="font-semibold text-[var(--color-text)]">{e.actor || "(unknown)"}</span>
                <span className="text-[var(--color-text-muted)]"> — {e.action}</span>
                {e.object_type && <span className="text-[var(--color-text-faint)]"> ({e.object_type}#{e.object_id})</span>}
              </div>
              <span className="whitespace-nowrap text-[var(--color-text-faint)]">{new Date(e.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Grade12Content() {
  const [courseId, setCourseId] = useState(null);
  const [showAudit, setShowAudit] = useState(false);

  useEffect(() => {
    ceephysicsApi.get("/admin/courses/").then((courses) => {
      setCourseId((courses.find((c) => c.programme === "grade_xii") || courses[0])?.id || null);
    });
  }, []);

  return (
    <div className="flex h-[calc(100vh-56px)] flex-col gap-3 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII Management</h1>
        <p className="text-xs text-[var(--color-text-muted)]">
          Free Physics curriculum tier — free after registration or login, never a commercial package, never
          divided into Complete Physics/Crash Course (v2.1 §7). Video lectures, PDF notes, practice MCQs and
          structured explanations all reuse the same Lecture Builder and Academic Content Studio as the paid
          catalog.
        </p>
      </div>

      <EnableToggle />

      <div className="flex flex-wrap gap-2">
        <Link href="/ceephysics/qbank/overview" className="hm-btn-outline text-xs">Manage QBank subjects/MCQs</Link>
        <Link href="/ceephysics/qbank/bulk-import" className="hm-btn-outline text-xs">Bulk upload MCQs</Link>
        <Link href="/ceephysics/qad" className="hm-btn-outline text-xs">QAD Management</Link>
        <button type="button" onClick={() => setShowAudit((v) => !v)} className="hm-btn-outline text-xs">
          {showAudit ? "Hide" : "Show"} admin audit log
        </button>
      </div>

      {showAudit && <AuditLog />}

      <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
        {courseId ? (
          <AcademicTree
            courseId={courseId}
            readOnly
            renderChapterBody={(chapter, helpers) => <CompactLectureList chapter={chapter} {...helpers} />}
          />
        ) : (
          <p className="p-4 text-sm text-[var(--color-text-muted)]">Loading…</p>
        )}
      </div>
    </div>
  );
}

export default function CeePhysicsGrade12Page() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Grade12Content />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
