"use client";

import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi, ceeprepUploadFields } from "@/lib/ceeprepApi";

function PlanForm({ onCreated }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceeprepApi.post("/admin/plans/", {
        name, price, duration_days: durationDays ? Number(durationDays) : null, is_active: true,
      });
      setName(""); setPrice(""); setDurationDays("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the plan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New plan</p>
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (e.g. Full Access)" className="hm-input" />
      <input required type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price (Rs.)" className="hm-input" />
      <input type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} placeholder="Duration in days (blank = lifetime)" className="hm-input" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Creating..." : "Create plan"}
      </button>
    </form>
  );
}

function PlanRow({ plan, onChanged }) {
  async function toggleActive() {
    await ceeprepApi.patch(`/admin/plans/${plan.id}/`, { is_active: !plan.is_active });
    onChanged();
  }

  return (
    <div className="hm-card flex items-center justify-between p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">{plan.name}</p>
        <p className="text-xs text-[var(--color-text-muted)]">Rs. {plan.price} · {plan.duration_days ? `${plan.duration_days} days` : "Lifetime"}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${plan.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
          {plan.is_active ? "Active" : "Hidden"}
        </span>
        <button onClick={toggleActive} className="hm-btn-outline text-xs">{plan.is_active ? "Hide" : "Show"}</button>
      </div>
    </div>
  );
}

function PaymentMethodForm({ onCreated }) {
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [qrImage, setQrImage] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceeprepUploadFields("/admin/payment-methods/", "POST", {
        name, instructions, is_active: "true",
        ...(qrImage ? { qr_code_image: qrImage } : {}),
      });
      setName(""); setInstructions(""); setQrImage(null);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the payment method.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New payment method</p>
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (e.g. eSewa)" className="hm-input" />
      <textarea required value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Instructions shown to students" rows={2} className="hm-input" />
      <input type="file" accept="image/*" onChange={(e) => setQrImage(e.target.files?.[0] || null)} className="text-xs" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Creating..." : "Create payment method"}
      </button>
    </form>
  );
}

function PaymentMethodRow({ method, onChanged }) {
  async function toggleActive() {
    await ceeprepApi.patch(`/admin/payment-methods/${method.id}/`, { is_active: !method.is_active });
    onChanged();
  }

  return (
    <div className="hm-card flex items-center justify-between p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">{method.name}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{method.instructions}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${method.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
          {method.is_active ? "Active" : "Hidden"}
        </span>
        <button onClick={toggleActive} className="hm-btn-outline text-xs">{method.is_active ? "Hide" : "Show"}</button>
      </div>
    </div>
  );
}

function PlansContent() {
  const [plans, setPlans] = useState([]);
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([ceeprepApi.get("/admin/plans/"), ceeprepApi.get("/admin/payment-methods/")])
      .then(([p, m]) => { setPlans(p); setMethods(m); })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  if (loading) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Subscription Plans</h1>
        <PlanForm onCreated={load} />
        {plans.map((p) => <PlanRow key={p.id} plan={p} onChanged={load} />)}
      </div>

      <div className="flex flex-col gap-3">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Payment Methods</h1>
        <PaymentMethodForm onCreated={load} />
        {methods.map((m) => <PaymentMethodRow key={m.id} method={m} onChanged={load} />)}
      </div>
    </div>
  );
}

export default function CeePrepPlansPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <PlansContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
