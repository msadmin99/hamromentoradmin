"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function StatCard({ label, value, href }) {
  const content = (
    <div className="hm-card h-full p-4">
      <p className="text-xs font-semibold text-[var(--color-text-muted)]">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-[var(--color-text)]">{value}</p>
    </div>
  );
  return href ? <Link href={href} className="block transition hover:opacity-80">{content}</Link> : content;
}

function OverviewContent() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ceephysicsApi
      .get("/admin/reports/summary/")
      .then(setSummary)
      .catch((err) => setError(err.message || "Couldn't load the report."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;
  if (error) return <p className="p-6 text-sm text-brand-red">{error}</p>;

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Overview</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Total students" value={summary.total_students} href="/ceephysics/students" />
        <StatCard label="Active paid-package holders" value={summary.active_subscriptions} href="/ceephysics/students" />
        <StatCard label="Pending payment verification" value={summary.pending_purchases} href="/ceephysics/payments" />
      </div>

      <div>
        <p className="mb-2 text-sm font-bold text-[var(--color-text)]">Student profiles & trials</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Incomplete profiles" value={summary.incomplete_profiles} href="/ceephysics/students?profile_status=incomplete" />
          <StatCard label="Pending profile review" value={summary.pending_profile_review} href="/ceephysics/trials" />
          <StatCard label="Needs correction" value={summary.profiles_needing_correction} href="/ceephysics/trials" />
          <StatCard label="Active trials" value={summary.active_trials} href="/ceephysics/trials?tab=active" />
          <StatCard label="Expired trials" value={summary.expired_trials} href="/ceephysics/students?trial_status=expired" />
          <StatCard label="Trial-to-paid conversions" value={summary.trial_to_paid_conversions} />
        </div>
      </div>

      <div className="hm-card p-4">
        <p className="mb-3 text-sm font-semibold text-[var(--color-text)]">Package-wise enrollment (currently active)</p>
        <div className="flex flex-col gap-2">
          {summary.package_enrollment.map((row) => (
            <div key={row.package_type} className="flex items-center justify-between text-sm">
              <span className="text-[var(--color-text)]">{row.label}</span>
              <span className="text-[var(--color-text-muted)]">{row.active_holders} active holder(s)</span>
            </div>
          ))}
        </div>
      </div>

      <div className="hm-card p-4">
        <p className="mb-3 text-sm font-semibold text-[var(--color-text)]">Revenue by plan (approved purchases)</p>
        {summary.revenue_by_plan.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">No approved purchases yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {summary.revenue_by_plan.map((row) => (
              <div key={row.plan_name} className="flex items-center justify-between text-sm">
                <span className="text-[var(--color-text)]">{row.plan_name}</span>
                <span className="text-[var(--color-text-muted)]">{row.count} purchase(s) — Rs. {row.total}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="hm-card p-4">
        <p className="mb-3 text-sm font-semibold text-[var(--color-text)]">Recent purchases</p>
        {summary.recent_purchases.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">Nothing submitted yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {summary.recent_purchases.map((p) => (
              <div key={p.id} className="flex items-center justify-between border-b border-[var(--color-border)] py-1.5 text-sm last:border-0">
                <span className="text-[var(--color-text)]">{p.username} — {p.plan_name}</span>
                <span className="text-xs font-semibold text-[var(--color-text-muted)]">{p.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CeePhysicsOverviewPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <OverviewContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
