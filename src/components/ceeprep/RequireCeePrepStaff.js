"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCeePrepAuth } from "@/lib/ceeprep-auth-context";

// Deliberately simpler than DrGutka's RequireStaff -- CEE Prep has no
// admin_role/permissions model yet (just is_staff), so there is no
// per-feature gate to check here, only "is anyone logged in at all".
export default function RequireCeePrepStaff({ children }) {
  const { user, loading, authError, refresh } = useCeePrepAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user && !authError) {
      router.replace("/ceeprep/login");
    }
  }, [loading, user, authError, router]);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-[var(--color-text-muted)]">Loading CEE Prep admin...</div>;
  }

  if (!user && authError) {
    return (
      <div role="alert" className="p-6 text-center">
        <p>{authError}</p>
        <button type="button" onClick={refresh} className="hm-btn-primary mt-3">Retry</button>
      </div>
    );
  }

  if (!user) return null;

  return children;
}
