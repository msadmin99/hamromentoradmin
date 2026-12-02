"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "", label: "All" },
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

function ScreenshotPanel({ purchaseId }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    ceephysicsApi
      .get(`/admin/purchases/${purchaseId}/`)
      .then(setDetail)
      .catch((err) => setError(err.message || "Couldn't load details."));
  }, [purchaseId]);

  if (error) return <p className="text-xs text-brand-red">{error}</p>;
  if (!detail) return <p className="text-xs text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-lg bg-[var(--color-surface-muted)] p-3">
      {detail.screenshot_url ? (
        /* eslint-disable-next-line @next/next/no-img-element -- a short-lived signed R2 URL, not a static asset */
        <img src={detail.screenshot_url} alt="Payment screenshot" className="max-h-64 rounded-lg border border-[var(--color-border)]" />
      ) : (
        <p className="text-xs text-[var(--color-text-muted)]">No screenshot uploaded.</p>
      )}
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold text-[var(--color-text)]">Audit trail</p>
        {detail.audit_log.map((entry) => (
          <p key={entry.id} className="text-xs text-[var(--color-text-muted)]">
            {entry.previous_status} → {entry.new_status} by {entry.actor || "system"}
            {entry.note ? ` — "${entry.note}"` : ""} ({new Date(entry.created_at).toLocaleString()})
          </p>
        ))}
      </div>
    </div>
  );
}

function PurchaseRow({ purchase, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function approve() {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/purchases/${purchase.id}/approve/`);
      onChanged();
    } catch (err) {
      setError(err.message || "Approval failed.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    const reason = promptForReason("Reason for rejecting this purchase?");
    if (!reason) return;
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/purchases/${purchase.id}/reject/`, { reason });
      onChanged();
    } catch (err) {
      setError(err.message || "Rejection failed.");
    } finally {
      setBusy(false);
    }
  }

  async function extend() {
    const days = prompt("Extend validity by how many days?");
    if (days === null) return;
    const parsed = Number(days);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      alert("Enter a positive whole number of days.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/purchases/${purchase.id}/extend/`, { days: parsed });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't extend validity.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{purchase.username} <span className="text-[var(--color-text-muted)]">({purchase.email})</span></p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {purchase.plan_name} · {purchase.payment_method_name || "—"} · ref: {purchase.payment_reference || "—"}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">Submitted {new Date(purchase.submitted_at).toLocaleString()}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
            purchase.status === "approved" ? "bg-brand-green-light text-brand-green"
              : purchase.status === "rejected" ? "bg-brand-red-light text-brand-red"
                : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
          }`}>
            {purchase.status}
          </span>
          <button onClick={() => setExpanded((v) => !v)} className="hm-btn-outline text-xs">
            {expanded ? "Hide" : "View"}
          </button>
        </div>
      </div>

      {expanded && <ScreenshotPanel purchaseId={purchase.id} />}

      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}

      {purchase.status === "pending" && (
        <div className="mt-3 flex gap-2">
          <button onClick={approve} disabled={busy} className="hm-btn-primary text-xs">Approve</button>
          <button onClick={reject} disabled={busy} className="hm-btn-outline text-xs">Reject</button>
        </div>
      )}
      {purchase.status === "approved" && purchase.expires_at && (
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-[var(--color-text-muted)]">Expires {new Date(purchase.expires_at).toLocaleDateString()}</span>
          <button onClick={extend} disabled={busy} className="hm-btn-outline text-xs">Extend validity</button>
        </div>
      )}
    </div>
  );
}

function PaymentsContent() {
  const [tab, setTab] = useState("pending");
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    setError("");
    ceephysicsApi
      .get(`/admin/purchases/${tab ? `?status=${tab}` : ""}`)
      .then(setPurchases)
      .catch((err) => setError(err.message || "Couldn't load purchases."))
      .finally(() => setLoading(false));
  }

  useEffect(load, [tab]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Payments & Subscriptions</h1>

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

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : purchases.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">Nothing here.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {purchases.map((p) => <PurchaseRow key={p.id} purchase={p} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsPaymentsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <PaymentsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
