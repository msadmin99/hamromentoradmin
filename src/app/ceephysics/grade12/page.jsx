"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// G12-CP04: the Grade-XII Physics Master Plan v1.1 Overview dashboard --
// real backend statistics only (/admin/grade12/overview/, G12-CP04),
// each linking to the section that actually manages it. Replaces the
// old G12-09/v2.1 "free module settings" page (EnableToggle/AuditLog
// below are the only two pieces carried over unchanged -- the module
// itself is still toggleable, and the audit trail is still useful).

function StatCard({ label, value, href }) {
  const body = (
    <div className="hm-card flex flex-col gap-1 p-4">
      <p className="text-2xl font-bold text-[var(--color-text)]">{value}</p>
      <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
    </div>
  );
  return href ? <Link href={href} className="transition hover:opacity-80">{body}</Link> : body;
}

function SectionCard({ title, description, href }) {
  return (
    <Link href={href} className="hm-card flex flex-col gap-1 p-4 transition hover:bg-[var(--color-surface-muted)]">
      <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
      <p className="text-xs text-[var(--color-text-muted)]">{description}</p>
    </Link>
  );
}

function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  function load() {
    ceephysicsApi.get("/admin/grade12/overview/").then(setData).catch((err) => setError(err.message));
  }

  useEffect(load, []);

  if (error) return <p className="text-sm text-brand-red">{error}</p>;
  if (!data) return <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Published lectures" value={data.published_lectures} href="/ceephysics/grade12/content" />
        <StatCard label="Numerical solutions" value={data.published_numericals} href="/ceephysics/grade12/numericals" />
        <StatCard label="Physics notes" value={data.published_notes} href="/ceephysics/grade12/notes" />
        <StatCard label="NEB past questions" value={data.published_past_questions} href="/ceephysics/grade12/past-questions" />
        <StatCard label="Published MCQs" value={data.published_mcqs} href="/ceephysics/grade12/mcq" />
        <StatCard label="Active premium students" value={data.active_premium_students} href="/ceephysics/students?package=grade_xii" />
        <StatCard label="Complimentary students" value={data.complimentary_students} href="/ceephysics/students?package=grade_xii" />
        <StatCard label="Pending payments" value={data.pending_payments} href="/ceephysics/payments" />
        <StatCard label="Upcoming live classes" value={data.upcoming_live_classes} href="/ceephysics/grade12/live-classes" />
        <StatCard label="Draft / unpublished" value={data.draft_resources} />
      </div>

      <div className="hm-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">Package: Grade-XII Physics</p>
          {data.package ? (
            <p className="text-xs text-[var(--color-text-muted)]">
              {data.package.name} · {data.package.price === null ? "Price not set" : `Rs. ${data.package.price}`} ·{" "}
              {data.package.fixed_expiry_at
                ? `Expires ${new Date(data.package.fixed_expiry_at).toLocaleDateString()}`
                : "No expiry date set yet"}
              {" · "}{data.package.is_active ? "Available for purchase" : "Hidden"}
            </p>
          ) : (
            <p className="text-xs text-brand-red">No Grade-XII package exists yet.</p>
          )}
        </div>
        <Link href="/ceephysics/plans" className="hm-btn-outline text-xs">Manage pricing</Link>
      </div>
    </div>
  );
}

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
            ? "Enabled — the Grade-XII tab and its APIs are live for students."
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
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII Physics</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        Independent NPR 1,499 premium package (Grade-XII Physics Master Plan v1.1) -- its own
        package_type=&apos;grade_xii&apos; entitlement, never merged with Complete Physics/Crash
        Course. Lecture video and question/problem text are always free; everything else below
        requires the package unless marked a free sample.
      </p>

      <Overview />
      <EnableToggle />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SectionCard title="Academic Content & Lectures" description="Curriculum, lectures, video, notes, MCQ assignment -- the existing Lecture Builder, scoped to Grade-XII." href="/ceephysics/grade12/content" />
        <SectionCard title="Numerical Solutions" description="Six-tab builder: question, video, written solution, PDF notes, classification, review." href="/ceephysics/grade12/numericals" />
        <SectionCard title="Physics Notes" description="PDF notes library across every Grade-XII lecture." href="/ceephysics/grade12/notes" />
        <SectionCard title="NEB Past Questions" description="Real examination questions by year, with written solutions and linked lectures." href="/ceephysics/grade12/past-questions" />
        {/* G12-PASTQ (2027-01-01): the past-paper spine. Papers and their
          * expected structure, transcription progress, and the faculty
          * repetition groups the analytics are built from. */}
        <SectionCard title="NEB Papers & Analytics" description="Transcription progress paper by paper, repetition groups, and a preview of the marks analytics before students see them." href="/ceephysics/grade12/neb-papers" />
        <SectionCard title="MCQ Practice" description="The existing QBank Question Library, scoped to Grade-XII chapters." href="/ceephysics/grade12/mcq" />
        {/* G12-7TAB (2026-12-29): the three new chapter tabs. */}
        <SectionCard title="Derivations" description="Mathematical proofs the NEB written paper asks for -- step-by-step, with assumptions and exam presentation." href="/ceephysics/grade12/derivations" />
        <SectionCard title="Q & A" description="Short reasoning questions by category -- why, give reason, explain, define, distinguish, describe, application." href="/ceephysics/grade12/concept-questions" />
        <SectionCard title="Formulas" description="Chapter-wise reference library of equations, symbols, SI units, dimensions and constants." href="/ceephysics/grade12/formulas" />
        <SectionCard title="Live Classes" description="Schedule, edit, cancel and complete Zoom sessions." href="/ceephysics/grade12/live-classes" />
        <SectionCard title="Packages & Pricing" description="Price, absolute exam expiry, and availability -- the existing Plans page." href="/ceephysics/plans" />
        <SectionCard title="Students & Access" description="Search, package filter, payment verification, complimentary grants -- the existing Students/Payments pages." href="/ceephysics/students?package=grade_xii" />
      </div>

      <AuditLog />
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
