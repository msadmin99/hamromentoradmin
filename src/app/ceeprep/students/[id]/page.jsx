"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi } from "@/lib/ceeprepApi";

function StudentDetailContent() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    ceeprepApi.get(`/admin/students/${id}/`).then(setStudent).catch((err) => setError(err.message));
  }, [id]);

  if (error) return <p className="p-6 text-sm text-brand-red">{error}</p>;
  if (!student) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">{student.username}</h1>
        <p className="text-sm text-[var(--color-text-muted)]">{student.email} · joined {new Date(student.date_joined).toLocaleDateString()}</p>
      </div>

      <div className="hm-card p-4">
        <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">Purchases ({student.purchases.length})</p>
        {student.purchases.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">None yet.</p>
        ) : (
          student.purchases.map((p) => (
            <div key={p.id} className="flex items-center justify-between border-b border-[var(--color-border)] py-1.5 text-sm last:border-0">
              <span>{p.plan_name} · {p.payment_method_name || "—"}</span>
              <span className="text-xs font-semibold text-[var(--color-text-muted)]">{p.status}</span>
            </div>
          ))
        )}
      </div>

      <div className="hm-card p-4">
        <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">Devices ({student.devices.length})</p>
        {student.devices.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">None registered.</p>
        ) : (
          student.devices.map((d) => (
            <div key={d.id} className="flex items-center justify-between border-b border-[var(--color-border)] py-1.5 text-sm last:border-0">
              <span>{d.platform} — {d.label || "Unlabeled"}</span>
              <span className="text-xs font-semibold text-[var(--color-text-muted)]">{d.status}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function CeePrepStudentDetailPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <StudentDetailContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
