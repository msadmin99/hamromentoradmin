"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const TABS = [
  { key: "review", label: "Review Queue" },
  { key: "active", label: "Active Trials" },
  { key: "classRequests", label: "Trial Class Requests" },
  { key: "settings", label: "Trial Settings" },
];

function promptForReason(question) {
  const reason = prompt(question);
  if (reason === null) return null;
  if (!reason.trim()) {
    alert("A reason is required.");
    return null;
  }
  return reason.trim();
}

const PROFILE_STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending review" },
  { value: "needs_correction", label: "Needs correction" },
  { value: "rejected", label: "Rejected" },
  { value: "approved", label: "Approved" },
];

function ProfileDetailPanel({ profileId }) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    ceephysicsApi.get(`/admin/student-profiles/${profileId}/`).then(setProfile).catch((err) => setError(err.message));
  }, [profileId]);

  if (error) return <p className="text-xs text-brand-red">{error}</p>;
  if (!profile) return <p className="text-xs text-[var(--color-text-muted)]">Loading...</p>;

  const rows = [
    ["Age", profile.age], ["Address", profile.address], ["Contact number", profile.contact_number],
    ["School type (Grades 6-10)", profile.school_type_detail ? `${profile.school_type} — ${profile.school_type_detail}` : profile.school_type],
    ["+2 college", profile.college_name], ["Academic status", profile.academic_status],
    ["Guardian type", profile.guardian_type], ["Father's name", profile.father_name],
    ["Guardian contact number", profile.guardian_contact_number], ["Guardian relationship", profile.guardian_relationship],
    ["Exemption reason", profile.exemption_reason],
  ];

  return (
    <div className="mt-2 flex flex-col gap-3 rounded-lg bg-[var(--color-surface-muted)] p-3">
      {profile.has_shared_guardian_number && (
        <p className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-800">
          ⚠ Another student shares this guardian contact number -- review manually (siblings may legitimately share one; this is not an automatic rejection).
        </p>
      )}
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          value ? (
            <p key={label} className="text-xs text-[var(--color-text)]">
              <span className="font-semibold text-[var(--color-text-muted)]">{label}: </span>{value}
            </p>
          ) : null
        ))}
      </div>
      {profile.correction_note && <p className="text-xs text-[var(--color-text)]"><span className="font-semibold">Correction note sent: </span>{profile.correction_note}</p>}
      {profile.rejection_reason && <p className="text-xs text-[var(--color-text)]"><span className="font-semibold">Rejection reason: </span>{profile.rejection_reason}</p>}

      <div>
        <p className="mb-1 text-xs font-semibold text-[var(--color-text)]">Review history</p>
        {profile.review_log.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">Nothing yet.</p>
        ) : (
          profile.review_log.map((entry) => (
            <p key={entry.id} className="text-xs text-[var(--color-text-muted)]">
              {entry.action} by {entry.actor_username || "system"}
              {entry.note ? ` — "${entry.note}"` : ""} ({new Date(entry.created_at).toLocaleString()})
            </p>
          ))
        )}
      </div>
    </div>
  );
}

function ReviewRow({ profile, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function approve() {
    if (!confirm(`Approve ${profile.username}'s profile and activate their trial (if trials are currently enabled)?`)) return;
    setBusy(true); setError("");
    try {
      await ceephysicsApi.post(`/admin/student-profiles/${profile.id}/approve/`);
      onChanged();
    } catch (err) {
      setError(err.message || "Approval failed.");
    } finally {
      setBusy(false);
    }
  }

  async function requestCorrection() {
    const note = promptForReason("What should the student correct? This note is shown to them.");
    if (!note) return;
    setBusy(true); setError("");
    try {
      await ceephysicsApi.post(`/admin/student-profiles/${profile.id}/request-correction/`, { note });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't request correction.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    const note = promptForReason("Reason for rejecting this profile? This is shown to the student.");
    if (!note) return;
    if (!confirm("Reject this application? The student can still edit and resubmit later.")) return;
    setBusy(true); setError("");
    try {
      await ceephysicsApi.post(`/admin/student-profiles/${profile.id}/reject/`, { note });
      onChanged();
    } catch (err) {
      setError(err.message || "Rejection failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {profile.full_name || profile.username} <span className="text-[var(--color-text-muted)]">({profile.username} · {profile.email})</span>
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {profile.submitted_at ? `Submitted ${new Date(profile.submitted_at).toLocaleString()}` : "Not yet submitted"}
            {profile.has_shared_guardian_number && <span className="ml-2 font-semibold text-amber-700">⚠ shared guardian number</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
            profile.status === "approved" ? "bg-brand-green-light text-brand-green"
              : profile.status === "rejected" ? "bg-brand-red-light text-brand-red"
                : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
          }`}>
            {profile.status.replace("_", " ")}
          </span>
          <button onClick={() => setExpanded((v) => !v)} className="hm-btn-outline text-xs">{expanded ? "Hide" : "View"}</button>
        </div>
      </div>

      {expanded && <ProfileDetailPanel profileId={profile.id} />}
      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}

      {profile.status === "pending" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={approve} disabled={busy} className="hm-btn-primary text-xs">Approve profile & activate trial</button>
          <button onClick={requestCorrection} disabled={busy} className="hm-btn-outline text-xs">Request correction</button>
          <button onClick={reject} disabled={busy} className="hm-btn-outline text-xs">Reject</button>
        </div>
      )}
    </div>
  );
}

function ReviewQueueTab() {
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true); setError("");
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (search) params.set("search", search);
    const qs = params.toString();
    ceephysicsApi.get(`/admin/student-profiles/${qs ? `?${qs}` : ""}`)
      .then(setProfiles).catch((err) => setError(err.message || "Couldn't load profiles.")).finally(() => setLoading(false));
  }

  useEffect(load, [status]);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-[var(--color-text-muted)]">
        Every submitted student profile -- review the full information before approving. Approving activates the
        entrance trial immediately, provided trials are currently enabled in Trial Settings.
      </p>
      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex flex-wrap gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, username or email" className="hm-input flex-1" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="hm-input w-auto">
          {PROFILE_STATUS_FILTERS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : profiles.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">Nothing here.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {profiles.map((p) => <ReviewRow key={p.id} profile={p} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

function ActiveTrialRow({ trial, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function extend() {
    const hours = prompt("Extend this trial by how many hours?");
    if (hours === null) return;
    const parsed = Number(hours);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      alert("Enter a positive whole number of hours.");
      return;
    }
    const reason = prompt("Reason for this extension? (shown in the audit history)") || "";
    if (!confirm(`Extend ${trial.username}'s ${trial.kind} trial by ${parsed} hour(s)? This does not create a second trial.`)) return;
    setBusy(true); setError("");
    try {
      await ceephysicsApi.post(`/admin/trials/${trial.id}/extend/`, { hours: parsed, reason });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't extend the trial.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    const reason = promptForReason("Reason for revoking this trial?");
    if (!reason) return;
    if (!confirm(`Revoke ${trial.username}'s ${trial.kind} trial? Any independently purchased or complimentary access is never affected.`)) return;
    setBusy(true); setError("");
    try {
      await ceephysicsApi.post(`/admin/trials/${trial.id}/revoke/`, { reason });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't revoke the trial.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {trial.username} <span className="text-[var(--color-text-muted)]">({trial.email})</span>
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {trial.kind === "grade12" ? "Grade-XII premium" : "Entrance"} trial · activated {new Date(trial.activated_at).toLocaleString()} ·
            {" "}expires {new Date(trial.expires_at).toLocaleString()} (Asia/Kathmandu)
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {trial.remaining_hours}h remaining{trial.extension_count ? ` · extended ${trial.extension_count}x` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/ceephysics/students?search=${encodeURIComponent(trial.username)}`} className="hm-btn-outline text-xs">Find student</Link>
          <button onClick={() => setExpanded((v) => !v)} className="hm-btn-outline text-xs">{expanded ? "Hide" : "History"}</button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 flex flex-col gap-1 rounded-lg bg-[var(--color-surface-muted)] p-3">
          {trial.action_log.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">No actions recorded yet.</p>
          ) : (
            trial.action_log.map((entry) => (
              <p key={entry.id} className="text-xs text-[var(--color-text-muted)]">
                {entry.action} by {entry.actor_username || "system"}
                {entry.note ? ` — "${entry.note}"` : ""} ({new Date(entry.created_at).toLocaleString()})
              </p>
            ))
          )}
        </div>
      )}

      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button onClick={extend} disabled={busy} className="hm-btn-outline text-xs">Extend</button>
        <button onClick={revoke} disabled={busy} className="hm-btn-outline text-xs text-brand-red">Revoke</button>
      </div>
    </div>
  );
}

function ActiveTrialsTab() {
  const [kind, setKind] = useState("");
  const [trials, setTrials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true); setError("");
    const qs = kind ? `?kind=${kind}` : "";
    ceephysicsApi.get(`/admin/trials/active/${qs}`).then(setTrials).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }

  useEffect(load, [kind]);

  return (
    <div className="flex flex-col gap-4">
      <select value={kind} onChange={(e) => setKind(e.target.value)} className="hm-input w-auto self-start">
        <option value="">All trial kinds</option>
        <option value="entrance">Entrance</option>
        <option value="grade12">Grade-XII premium</option>
      </select>
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : trials.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No currently active trials.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {trials.map((t) => <ActiveTrialRow key={t.id} trial={t} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

const PACKAGE_TYPE_LABELS = {
  complete: "Complete Physics",
  crash: "Crash Course",
  grade_xii: "Grade-XII Physics",
};

const CLASS_REQUEST_STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

function TrialClassRequestRow({ request, defaultDurationDays, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function approve() {
    const input = prompt(
      `Approve this request for how many days of trial access? (leave blank for the default of ${defaultDurationDays} day(s))`,
    );
    if (input === null) return;
    let durationDays;
    if (input.trim()) {
      const parsed = Number(input);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        alert("Enter a positive whole number of days, or leave it blank for the default.");
        return;
      }
      durationDays = parsed;
    }
    if (!confirm(`Approve ${request.username}'s trial request for ${PACKAGE_TYPE_LABELS[request.package_type]}? This grants only that one package.`)) return;
    setBusy(true); setError("");
    try {
      await ceephysicsApi.post(`/admin/trial-class-requests/${request.id}/approve/`, durationDays ? { duration_days: durationDays } : {});
      onChanged();
    } catch (err) {
      setError(err.message || "Approval failed.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    const reason = promptForReason("Reason for rejecting this trial request? This is shown to the student by email.");
    if (!reason) return;
    setBusy(true); setError("");
    try {
      await ceephysicsApi.post(`/admin/trial-class-requests/${request.id}/reject/`, { reason });
      onChanged();
    } catch (err) {
      setError(err.message || "Rejection failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {request.username} <span className="text-[var(--color-text-muted)]">({request.email})</span>
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {PACKAGE_TYPE_LABELS[request.package_type]} · requested {new Date(request.requested_at).toLocaleString()}
            {request.decided_at && ` · decided ${new Date(request.decided_at).toLocaleString()} by ${request.decided_by_username || "system"}`}
          </p>
          {request.status === "approved" && request.expires_at && (
            <p className="text-xs text-[var(--color-text-muted)]">Trial expires {new Date(request.expires_at).toLocaleString()}</p>
          )}
          {request.status === "rejected" && request.rejection_reason && (
            <p className="text-xs text-[var(--color-text-muted)]"><span className="font-semibold">Reason: </span>{request.rejection_reason}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
            request.status === "approved" ? "bg-brand-green-light text-brand-green"
              : request.status === "rejected" ? "bg-brand-red-light text-brand-red"
                : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
          }`}>
            {request.status}
          </span>
          <Link href={`/ceephysics/students?search=${encodeURIComponent(request.username)}`} className="hm-btn-outline text-xs">Find student</Link>
        </div>
      </div>

      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}

      {request.status === "pending" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={approve} disabled={busy} className="hm-btn-primary text-xs">Approve</button>
          <button onClick={reject} disabled={busy} className="hm-btn-outline text-xs text-brand-red">Reject</button>
        </div>
      )}
    </div>
  );
}

function TrialClassRequestsTab() {
  const [status, setStatus] = useState("pending");
  const [packageType, setPackageType] = useState("");
  const [search, setSearch] = useState("");
  const [requests, setRequests] = useState([]);
  const [summary, setSummary] = useState(null);
  const [defaultDurationDays, setDefaultDurationDays] = useState(3);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true); setError("");
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (packageType) params.set("package_type", packageType);
    if (search) params.set("search", search);
    const qs = params.toString();
    Promise.all([
      ceephysicsApi.get(`/admin/trial-class-requests/${qs ? `?${qs}` : ""}`),
      ceephysicsApi.get("/admin/trial-class-requests/summary/"),
    ])
      .then(([requestsData, summaryData]) => { setRequests(requestsData); setSummary(summaryData); })
      .catch((err) => setError(err.message || "Couldn't load trial class requests."))
      .finally(() => setLoading(false));
  }

  useEffect(load, [status, packageType]);
  useEffect(() => {
    ceephysicsApi.get("/admin/trial-settings/").then((s) => setDefaultDurationDays(s.trial_class_duration_days)).catch(() => {});
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-[var(--color-text-muted)]">
        Website &quot;Start Trial Class&quot; requests -- approving grants a short, time-limited complimentary purchase for
        exactly the requested package only (never the other two), through the same audited purchase/entitlement
        path as a real purchase.
      </p>

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Total", summary.total], ["Pending", summary.pending], ["Approved", summary.approved], ["Rejected", summary.rejected]].map(([label, value]) => (
            <div key={label} className="hm-card p-3 text-center">
              <p className="text-lg font-bold text-[var(--color-text)]">{value}</p>
              <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex flex-wrap gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by username or email" className="hm-input flex-1" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="hm-input w-auto">
          {CLASS_REQUEST_STATUS_FILTERS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select value={packageType} onChange={(e) => setPackageType(e.target.value)} className="hm-input w-auto">
          <option value="">All packages</option>
          {Object.entries(PACKAGE_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : requests.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">Nothing here.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {requests.map((r) => (
            <TrialClassRequestRow key={r.id} request={r} defaultDurationDays={defaultDurationDays} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  );
}

const SCOPE_FIELDS = [
  { key: "scope_complete_lectures", label: "Complete Physics lectures" },
  { key: "scope_crash_lectures", label: "Crash Course lectures" },
  { key: "scope_qbank", label: "Common QBank" },
  { key: "scope_qad", label: "Common QAD" },
];

function SettingsTab() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState(null);

  useEffect(() => {
    ceephysicsApi.get("/admin/trial-settings/").then(setSettings).catch((err) => setError(err.message));
  }, []);

  async function save(e) {
    e.preventDefault();
    if (!settings.trials_enabled) {
      if (!confirm("Trials are OFF. Students whose profiles get approved will not receive a trial until you turn this on. Continue saving?")) return;
    }
    setSaving(true); setError("");
    try {
      const updated = await ceephysicsApi.put("/admin/trial-settings/", settings);
      setSettings(updated);
      setSavedAt(new Date());
    } catch (err) {
      setError(err.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (!settings) return <p className="text-sm text-[var(--color-text-muted)]">{error || "Loading..."}</p>;

  return (
    <form onSubmit={save} className="flex max-w-xl flex-col gap-4">
      <div className="hm-card flex flex-col gap-3 p-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
          <input type="checkbox" checked={settings.trials_enabled} onChange={(e) => setSettings({ ...settings, trials_enabled: e.target.checked })} />
          Trials are available (launch readiness)
        </label>
        <p className="text-xs text-[var(--color-text-muted)]">
          Keep this OFF until students have a real, working way to access the Android app. While off, profile
          approval still works normally but does not activate a trial. Turning this ON immediately activates the
          entrance trial for every already-approved profile that is still missing one -- it never restarts or
          shortens a trial that already exists.
        </p>
      </div>

      <div className="hm-card flex flex-col gap-3 p-4">
        <label className="block text-xs font-semibold text-[var(--color-text-muted)]">
          Standard trial duration (hours) -- applies to new trials only, never changes an already-running trial&apos;s expiry
        </label>
        <input
          type="number" min="1" value={settings.duration_hours}
          onChange={(e) => setSettings({ ...settings, duration_hours: Number(e.target.value) })}
          className="hm-input w-40"
        />
      </div>

      <div className="hm-card flex flex-col gap-3 p-4">
        <p className="text-sm font-semibold text-[var(--color-text)]">Entrance trial scope</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          These apply immediately to every currently active trial, not just new ones -- a scope change is about what
          content trials can reach, not about restarting or extending any trial&apos;s duration.
        </p>
        {SCOPE_FIELDS.map((f) => (
          <label key={f.key} className="flex items-center gap-2 text-sm text-[var(--color-text)]">
            <input type="checkbox" checked={settings[f.key]} onChange={(e) => setSettings({ ...settings, [f.key]: e.target.checked })} />
            {f.label}
          </label>
        ))}
      </div>

      <div className="hm-card flex flex-col gap-3 p-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
          <input
            type="checkbox" checked={settings.grade12_premium_trial_enabled}
            onChange={(e) => setSettings({ ...settings, grade12_premium_trial_enabled: e.target.checked })}
          />
          Independent Grade-XII premium trial
        </label>
        <p className="text-xs text-[var(--color-text-muted)]">
          Off by default. Never implied by the entrance trial above -- its own separate eligibility pool, requires an
          approved profile, and (like the entrance trial) still requires the launch-readiness switch above to be on.
        </p>
      </div>

      <div className="hm-card flex flex-col gap-3 p-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
          <input
            type="checkbox" checked={settings.trial_class_requests_enabled}
            onChange={(e) => setSettings({ ...settings, trial_class_requests_enabled: e.target.checked })}
          />
          Website &quot;Start Trial Class&quot; requests are available (launch gate)
        </label>
        <p className="text-xs text-[var(--color-text-muted)]">
          A completely separate request/review flow from the entrance/Grade-XII trials above -- a visitor on the
          public website requests a trial of one specific package, which an admin reviews on the &quot;Trial Class
          Requests&quot; tab. Off by default. While off, the website refuses new requests.
        </p>
        <label className="block text-xs font-semibold text-[var(--color-text-muted)]">
          Default trial length (days) -- used unless the approving admin overrides it per-request
        </label>
        <input
          type="number" min="1" value={settings.trial_class_duration_days}
          onChange={(e) => setSettings({ ...settings, trial_class_duration_days: Number(e.target.value) })}
          className="hm-input w-40"
        />
      </div>

      {error && <p className="max-w-lg rounded-lg bg-brand-red-light px-3 py-2 text-xs font-medium text-brand-red">{error}</p>}
      {savedAt && !error && <p className="text-xs font-medium text-green-700">Saved at {savedAt.toLocaleTimeString()}.</p>}
      <button type="submit" disabled={saving} className="hm-btn-primary self-start">{saving ? "Saving..." : "Save trial settings"}</button>
    </form>
  );
}

function TrialsContent() {
  const [tab, setTab] = useState("review");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const fromUrl = new URLSearchParams(window.location.search).get("tab");
    if (fromUrl) setTab(fromUrl);
  }, []);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Trial Review & Settings</h1>

      <div className="flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              tab === t.key ? "bg-brand-blue text-white" : "bg-white text-[var(--color-text-muted)] border border-[var(--color-border)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "review" && <ReviewQueueTab />}
      {tab === "active" && <ActiveTrialsTab />}
      {tab === "classRequests" && <TrialClassRequestsTab />}
      {tab === "settings" && <SettingsTab />}
    </div>
  );
}

export default function CeePhysicsTrialsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <TrialsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
