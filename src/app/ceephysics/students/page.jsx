"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const PACKAGE_FILTERS = [
  { value: "", label: "All packages" },
  { value: "complete", label: "Complete Physics" },
  { value: "crash", label: "Crash Course" },
  { value: "grade_xii", label: "Grade-XII Physics" },
];

const PROFILE_STATUS_FILTERS = [
  { value: "", label: "Any profile status" },
  { value: "incomplete", label: "Incomplete" },
  { value: "pending", label: "Pending review" },
  { value: "needs_correction", label: "Needs correction" },
  { value: "rejected", label: "Rejected" },
  { value: "approved", label: "Approved" },
];

const TRIAL_STATUS_FILTERS = [
  { value: "", label: "Any trial status" },
  { value: "none", label: "Never requested" },
  { value: "active", label: "Active" },
  { value: "expired", label: "Expired" },
  { value: "revoked", label: "Revoked" },
];

const ACADEMIC_STATUS_FILTERS = [
  { value: "", label: "Any academic status" },
  { value: "studying_xii", label: "Studying Grade XII" },
  { value: "passed_xii", label: "Passed Grade XII" },
];

const SCHOOL_TYPE_FILTERS = [
  { value: "", label: "Any school type" },
  { value: "government", label: "Government" },
  { value: "private", label: "Private" },
  { value: "mixed", label: "Mixed" },
];

function profileBadgeClass(status) {
  if (status === "approved") return "bg-brand-green-light text-brand-green";
  if (status === "rejected") return "bg-brand-red-light text-brand-red";
  if (status === "pending" || status === "needs_correction") return "bg-amber-100 text-amber-800";
  return "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]";
}

function trialBadgeClass(status) {
  if (status === "active" || status === "extended") return "bg-brand-green-light text-brand-green";
  if (status === "revoked") return "bg-brand-red-light text-brand-red";
  if (status === "expired") return "bg-amber-100 text-amber-800";
  return "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]";
}

function StudentsContent() {
  // G12-CP04: ?package=grade_xii lets the Grade-XII admin's own
  // Students & Access link straight into this one shared page,
  // pre-filtered -- never a second students list. WEB-CP04 extends the
  // same deep-link convention to ?search=/?profile_status=/
  // ?trial_status=. Read directly from window.location rather than
  // next/navigation's useSearchParams, so this client component never
  // needs a Suspense boundary just for a few optional deep-link params.
  const [search, setSearch] = useState("");
  const [packageFilter, setPackageFilter] = useState("");
  const [profileStatus, setProfileStatus] = useState("");
  const [trialStatus, setTrialStatus] = useState("");
  const [academicStatus, setAcademicStatus] = useState("");
  const [schoolType, setSchoolType] = useState("");
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("package")) setPackageFilter(params.get("package"));
    if (params.get("search")) setSearch(params.get("search"));
    if (params.get("profile_status")) setProfileStatus(params.get("profile_status"));
    if (params.get("trial_status")) setTrialStatus(params.get("trial_status"));
  }, []);

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (packageFilter) params.set("package_type", packageFilter);
    if (profileStatus) params.set("profile_status", profileStatus);
    if (trialStatus) params.set("trial_status", trialStatus);
    if (academicStatus) params.set("academic_status", academicStatus);
    if (schoolType) params.set("school_type", schoolType);
    const qs = params.toString();
    ceephysicsApi
      .get(`/admin/students/${qs ? `?${qs}` : ""}`)
      .then(setStudents)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(load, [packageFilter, profileStatus, trialStatus, academicStatus, schoolType]);

  function handleSearch(e) {
    e.preventDefault();
    load();
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Students</h1>

      <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
        <input
          value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, username, email or contact number" className="hm-input flex-1 basis-64"
        />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <select value={packageFilter} onChange={(e) => setPackageFilter(e.target.value)} className="hm-input w-auto">
          {PACKAGE_FILTERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <select value={profileStatus} onChange={(e) => setProfileStatus(e.target.value)} className="hm-input w-auto">
          {PROFILE_STATUS_FILTERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <select value={trialStatus} onChange={(e) => setTrialStatus(e.target.value)} className="hm-input w-auto">
          {TRIAL_STATUS_FILTERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <select value={academicStatus} onChange={(e) => setAcademicStatus(e.target.value)} className="hm-input w-auto">
          {ACADEMIC_STATUS_FILTERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <select value={schoolType} onChange={(e) => setSchoolType(e.target.value)} className="hm-input w-auto">
          {SCHOOL_TYPE_FILTERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : students.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No students found.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {students.map((s) => (
            <Link key={s.id} href={`/ceephysics/students/${s.id}`} className="hm-card flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-[var(--color-surface-muted)]">
              <div>
                <p className="text-sm font-semibold text-[var(--color-text)]">{s.full_name || s.username}</p>
                <p className="text-xs text-[var(--color-text-muted)]">{s.username} · {s.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                <span>{s.purchase_count} purchase(s)</span>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${profileBadgeClass(s.profile_status)}`}>
                  {s.profile_status.replace("_", " ")}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${trialBadgeClass(s.trial_status)}`}>
                  trial: {s.trial_status.replace("_", " ")}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${s.has_active_access ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)]"}`}>
                  {s.has_active_access ? "Active access" : "No access"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsStudentsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <StudentsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
