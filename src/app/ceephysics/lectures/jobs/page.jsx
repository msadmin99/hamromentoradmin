"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Video Upload & Processing Manager (AAM-04b): read-only visibility
// across every lecture's recent direct-upload jobs -- troubleshooting,
// not a new interaction (retry lives on the Lecture Builder itself).

const STATUS_STYLE = {
  done: "bg-brand-green-light text-brand-green",
  failed: "bg-brand-red/10 text-brand-red",
  queued: "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]",
};

function JobsContent() {
  const [jobs, setJobs] = useState(null);

  useEffect(() => {
    ceephysicsApi.get("/admin/video-jobs/").then(setJobs);
  }, []);

  return (
    <div className="flex flex-col gap-4 p-6">
      <div>
        <Link href="/ceephysics/lectures" className="text-sm text-brand-blue">← Courses</Link>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Video Upload &amp; Processing Manager</h1>
        <p className="text-sm text-[var(--color-text-muted)]">Recent direct video uploads across all lectures.</p>
      </div>
      {jobs === null ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
      ) : jobs.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No video processing jobs yet.</p>
      ) : (
        <div className="hm-card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[var(--color-surface-muted)] text-left text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-2">Lecture</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Message</th>
                <th className="px-4 py-2">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="px-4 py-2">
                    <Link href={`/ceephysics/lectures/${j.lecture_id}`} className="text-brand-blue hover:underline">{j.lecture_title}</Link>
                  </td>
                  <td className="px-4 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[j.status] || STATUS_STYLE.queued}`}>{j.status}</span>
                  </td>
                  <td className="px-4 py-2 text-xs text-[var(--color-text-muted)]">{j.error_message || j.progress_message}</td>
                  <td className="px-4 py-2 text-xs text-[var(--color-text-muted)]">{new Date(j.updated_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsVideoJobsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <JobsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
