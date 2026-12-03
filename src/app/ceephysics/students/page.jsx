"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function StudentsContent() {
  const [search, setSearch] = useState("");
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load(q) {
    setLoading(true);
    ceephysicsApi
      .get(`/admin/students/${q ? `?search=${encodeURIComponent(q)}` : ""}`)
      .then(setStudents)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => load(""), []);

  function handleSearch(e) {
    e.preventDefault();
    load(search);
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Students</h1>

      <form onSubmit={handleSearch} className="flex gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by username or email" className="hm-input" />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : students.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No students found.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {students.map((s) => (
            <Link key={s.id} href={`/ceephysics/students/${s.id}`} className="hm-card flex items-center justify-between p-4 hover:bg-[var(--color-surface-muted)]">
              <div>
                <p className="text-sm font-semibold text-[var(--color-text)]">{s.username}</p>
                <p className="text-xs text-[var(--color-text-muted)]">{s.email}</p>
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]">
                <span>{s.purchase_count} purchase(s)</span>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${s.has_active_access ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)]"}`}>
                  {s.has_active_access ? "Active" : "No access"}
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
