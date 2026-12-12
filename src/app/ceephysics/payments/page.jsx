"use client";

import Link from "next/link";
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
    // A screenshot alone never establishes that payment was received --
    // this is the explicit manual-verification confirmation the admin
    // must give before any approval, not just a generic "are you sure".
    const confirmed = confirm(
      `Confirm manual verification:\n\nI have personally checked the company's bank account/statement and confirmed that ` +
      `this exact payment (ref: ${purchase.payment_reference || "—"}) for NPR ${purchase.price_at_purchase ?? "—"} ` +
      `was actually received for ${purchase.plan_name}.\n\n` +
      `Approve and activate access now?`,
    );
    if (!confirmed) return;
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
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {purchase.username} <span className="text-[var(--color-text-muted)]">({purchase.email})</span>
            {" "}
            <Link href={`/ceephysics/students?search=${encodeURIComponent(purchase.username)}`} className="text-xs font-semibold text-brand-blue">
              view entitlements →
            </Link>
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {purchase.plan_name} · NPR {purchase.price_at_purchase ?? "—"} · {purchase.payment_method_name || "—"} · ref: {purchase.payment_reference || "—"}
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

const PACKAGE_FILTERS = [
  { value: "", label: "All packages" },
  { value: "complete", label: "Complete Physics" },
  { value: "crash", label: "Crash Course" },
  { value: "grade_xii", label: "Grade-XII Physics" },
];

function ComplimentaryGrantForm({ onGranted }) {
  const [plans, setPlans] = useState([]);
  const [username, setUsername] = useState("");
  const [planId, setPlanId] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    ceephysicsApi.get("/admin/plans/").then((data) => {
      setPlans(data);
      if (data.length) setPlanId(String(data[0].id));
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      await ceephysicsApi.post("/admin/purchases/complimentary/", {
        username, plan_id: Number(planId), note,
      });
      setSuccess(`Complimentary access granted to ${username}.`);
      setUsername(""); setNote("");
      onGranted();
    } catch (err) {
      setError(err.message || "Couldn't grant complimentary access.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Grant complimentary access</p>
      <p className="text-xs text-[var(--color-text-muted)]">
        Creates an already-approved purchase with no real payment -- identical academic access to a
        paying student, excluded from revenue reporting. Works for any package, including Grade-XII.
      </p>
      <div className="flex flex-wrap gap-2">
        <input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Student username" className="hm-input flex-1" />
        <select required value={planId} onChange={(e) => setPlanId(e.target.value)} className="hm-input w-auto">
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional -- why this was granted)" className="hm-input" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      {success && <p className="text-xs text-brand-green">{success}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Granting..." : "Grant access"}
      </button>
    </form>
  );
}

function PaymentsContent() {
  const [tab, setTab] = useState("pending");
  const [packageFilter, setPackageFilter] = useState("");
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (tab) params.set("status", tab);
    if (packageFilter) params.set("package_type", packageFilter);
    const qs = params.toString();
    ceephysicsApi
      .get(`/admin/purchases/${qs ? `?${qs}` : ""}`)
      .then(setPurchases)
      .catch((err) => setError(err.message || "Couldn't load purchases."))
      .finally(() => setLoading(false));
  }

  useEffect(load, [tab, packageFilter]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Payments & Subscriptions</h1>

      <ComplimentaryGrantForm onGranted={load} />

      <select value={packageFilter} onChange={(e) => setPackageFilter(e.target.value)} className="hm-input w-auto self-start">
        {PACKAGE_FILTERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      </select>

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
