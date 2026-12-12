"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function Section({ title, children }) {
  return (
    <div className="hm-card p-4">
      <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">{title}</p>
      {children}
    </div>
  );
}

function Field({ label, value }) {
  if (!value) return null;
  return (
    <p className="text-xs text-[var(--color-text)]">
      <span className="font-semibold text-[var(--color-text-muted)]">{label}: </span>{value}
    </p>
  );
}

function TrialCard({ trial, label }) {
  if (!trial || trial.status === "not_requested") {
    return <p className="text-xs text-[var(--color-text-muted)]">{label}: not requested.</p>;
  }
  return (
    <div className="rounded-lg bg-[var(--color-surface-muted)] p-2">
      <p className="text-xs font-semibold text-[var(--color-text)]">{label}: {trial.status}</p>
      {trial.expires_at && (
        <p className="text-xs text-[var(--color-text-muted)]">
          Expires {new Date(trial.expires_at).toLocaleString()} · {trial.remaining_hours}h remaining
          {trial.extension_count ? ` · extended ${trial.extension_count}x` : ""}
        </p>
      )}
      {trial.revoked_reason && <p className="text-xs text-brand-red">Revoked: {trial.revoked_reason}</p>}
    </div>
  );
}

function DeviceActionRow({ device, onChanged }) {
  const [busy, setBusy] = useState(false);

  async function approve() {
    setBusy(true);
    try {
      await ceephysicsApi.post(`/admin/devices/${device.id}/approve/`);
      onChanged();
    } catch (err) {
      alert(err.message || "Couldn't approve the device.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    const reason = prompt(
      device.status === "pending" ? "Reason for rejecting this device?" : "Reason for revoking this device?"
    );
    if (!reason || !reason.trim()) {
      if (reason !== null) alert("A reason is required.");
      return;
    }
    setBusy(true);
    try {
      await ceephysicsApi.post(`/admin/devices/${device.id}/revoke/`, { reason: reason.trim() });
      onChanged();
    } catch (err) {
      alert(err.message || "Couldn't revoke the device.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-between border-b border-[var(--color-border)] py-1.5 text-sm last:border-0">
      <span>{device.platform} — {device.label || "Unlabeled"}</span>
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">{device.status}</span>
        {device.status === "pending" && (
          <button onClick={approve} disabled={busy} className="text-xs font-semibold text-brand-blue">Approve</button>
        )}
        {device.status !== "revoked" && (
          <button onClick={revoke} disabled={busy} className="text-xs font-semibold text-brand-red">
            {device.status === "pending" ? "Reject" : "Revoke"}
          </button>
        )}
      </div>
    </div>
  );
}

function StudentDetailContent() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [entitlements, setEntitlements] = useState(null);
  const [error, setError] = useState("");

  function load() {
    Promise.all([
      ceephysicsApi.get(`/admin/students/${id}/`),
      ceephysicsApi.get(`/admin/students/${id}/entitlements/`),
    ])
      .then(([s, e]) => { setStudent(s); setEntitlements(e); })
      .catch((err) => setError(err.message));
  }

  useEffect(load, [id]);

  if (error) return <p className="p-6 text-sm text-brand-red">{error}</p>;
  if (!student || !entitlements) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  const profile = entitlements.profile;
  const entranceTrial = entitlements.trials.find((t) => t.kind === "entrance");
  const grade12Trial = entitlements.trials.find((t) => t.kind === "grade12");

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">{profile?.full_name || student.username}</h1>
        <p className="text-sm text-[var(--color-text-muted)]">{student.username} · {student.email} · joined {new Date(student.date_joined).toLocaleDateString()}</p>
      </div>

      {/* 1. Personal information */}
      <Section title="1. Personal information">
        {profile ? (
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            <Field label="Age" value={profile.age} />
            <Field label="Address" value={profile.address} />
            <Field label="Student contact number" value={profile.contact_number} />
          </div>
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">No profile submitted yet.</p>
        )}
      </Section>

      {/* 2. Educational background */}
      {profile && (
        <Section title="2. Educational background">
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            <Field label="School type (Grades 6-10)" value={profile.school_type_detail ? `${profile.school_type} — ${profile.school_type_detail}` : profile.school_type} />
            <Field label="+2 college" value={profile.college_name} />
            <Field label="Academic status" value={profile.academic_status} />
          </div>
        </Section>
      )}

      {/* 3. Guardian information */}
      {profile && (
        <Section title="3. Guardian information">
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            <Field label="Guardian type" value={profile.guardian_type} />
            <Field label="Father's name" value={profile.father_name} />
            <Field label="Guardian contact number" value={profile.guardian_contact_number} />
            <Field label="Guardian relationship" value={profile.guardian_relationship} />
            <Field label="Adult exemption reason" value={profile.exemption_reason} />
          </div>
          {profile.has_shared_guardian_number && (
            <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-800">
              ⚠ Another student shares this guardian contact number -- not an automatic problem (siblings may share one).
            </p>
          )}
        </Section>
      )}

      {/* 4. Profile verification */}
      <Section title="4. Profile verification">
        {profile ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-[var(--color-text)]">
              Status: <span className="font-semibold">{profile.status.replace("_", " ")}</span>
              {profile.submitted_at ? ` · submitted ${new Date(profile.submitted_at).toLocaleString()}` : ""}
            </p>
            {profile.correction_note && <Field label="Correction note" value={profile.correction_note} />}
            {profile.rejection_reason && <Field label="Rejection reason" value={profile.rejection_reason} />}
            <div>
              <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Review history</p>
              {(profile.review_log || []).length === 0 ? (
                <p className="text-xs text-[var(--color-text-muted)]">None yet.</p>
              ) : (
                profile.review_log.map((entry) => (
                  <p key={entry.id} className="text-xs text-[var(--color-text-muted)]">
                    {entry.action} by {entry.actor_username || "system"}{entry.note ? ` — "${entry.note}"` : ""} ({new Date(entry.created_at).toLocaleString()})
                  </p>
                ))
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">Profile not started.</p>
        )}
      </Section>

      {/* 5. Trial access */}
      <Section title="5. Trial access">
        <div className="flex flex-col gap-2">
          <TrialCard trial={entranceTrial} label="Entrance trial" />
          <TrialCard trial={grade12Trial} label="Grade-XII premium trial" />
        </div>
      </Section>

      {/* 6. Purchased packages */}
      <Section title={`6. Purchased packages (${student.purchases.length})`}>
        {student.purchases.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">None yet.</p>
        ) : (
          student.purchases.map((p) => (
            <div key={p.id} className="flex items-center justify-between border-b border-[var(--color-border)] py-1.5 text-sm last:border-0">
              <span>{p.plan_name} · {p.payment_method_name || "—"}{p.is_complimentary ? " (complimentary)" : ""}</span>
              <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                {p.status}{p.expires_at ? ` · expires ${new Date(p.expires_at).toLocaleDateString()}` : ""}
              </span>
            </div>
          ))
        )}
      </Section>

      {/* 7. Payment history */}
      <Section title="7. Payment history">
        {student.purchases.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">None yet.</p>
        ) : (
          student.purchases.map((p) => (
            <div key={p.id} className="flex items-center justify-between border-b border-[var(--color-border)] py-1.5 text-sm last:border-0">
              <span>ref: {p.payment_reference || "—"} · submitted {new Date(p.submitted_at).toLocaleDateString()}</span>
              <span className="text-xs text-[var(--color-text-muted)]">{p.decided_by ? `decided by ${p.decided_by}` : ""}</span>
            </div>
          ))
        )}
      </Section>

      {/* 8. Administrative action history (devices, already shown separately below) */}
      <Section title={`8. Devices (${student.devices.length})`}>
        {student.devices.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">None registered.</p>
        ) : (
          student.devices.map((d) => <DeviceActionRow key={d.id} device={d} onChanged={load} />)
        )}
      </Section>
    </div>
  );
}

export default function CeePhysicsStudentDetailPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <StudentDetailContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
