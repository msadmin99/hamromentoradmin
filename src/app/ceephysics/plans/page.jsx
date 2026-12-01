"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

const PACKAGE_TYPES = [
  { value: "complete", label: "Complete course" },
  { value: "unit", label: "Unit-based" },
  { value: "chapter", label: "Chapter-based" },
  { value: "crash", label: "Crash course" },
  { value: "revision", label: "Revision course" },
  { value: "test_only", label: "Test-only package" },
  { value: "demo", label: "Free demonstration" },
];

function MultiPicker({ label, options, selected, onChange }) {
  function toggle(id) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{label}</label>
      <div className="flex max-h-32 flex-col gap-1 overflow-y-auto rounded-lg border border-[var(--color-border)] p-2">
        {options.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">None yet.</p>}
        {options.map((opt) => (
          <label key={opt.id} className="flex items-center gap-2 text-xs text-[var(--color-text)]">
            <input type="checkbox" checked={selected.includes(opt.id)} onChange={() => toggle(opt.id)} />
            {opt.name}
          </label>
        ))}
      </div>
    </div>
  );
}

function PlanForm({ courses, units, chapters, onCreated }) {
  const [name, setName] = useState("");
  const [packageType, setPackageType] = useState("complete");
  const [price, setPrice] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [scopeCourse, setScopeCourse] = useState("");
  const [scopeUnits, setScopeUnits] = useState([]);
  const [scopeChapters, setScopeChapters] = useState([]);
  const [includesVideo, setIncludesVideo] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/plans/", {
        name,
        package_type: packageType,
        price: price === "" ? null : price,
        duration_days: durationDays ? Number(durationDays) : null,
        is_active: true,
        scope_course: scopeCourse || null,
        scope_units: scopeUnits,
        scope_chapters: scopeChapters,
        includes_video_access: includesVideo,
      });
      setName(""); setPrice(""); setDurationDays(""); setScopeCourse(""); setScopeUnits([]); setScopeChapters([]);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the plan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New course/package</p>
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (e.g. Complete Physics, Mechanics Crash Course)" className="hm-input" />

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Package type</label>
        <select value={packageType} onChange={(e) => setPackageType(e.target.value)} className="hm-input">
          {PACKAGE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price in NPR (leave blank until decided -- cannot be purchased without one)" className="hm-input" />
      <input type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} placeholder="Duration in days (blank = lifetime)" className="hm-input" />

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Complete-course scope (leave unset for full access)</label>
        <select value={scopeCourse} onChange={(e) => setScopeCourse(e.target.value)} className="hm-input">
          <option value="">-- no course scope --</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <MultiPicker label="Unit scope (for unit-based/crash/revision packages)" options={units} selected={scopeUnits} onChange={setScopeUnits} />
      <MultiPicker label="Chapter scope (for chapter-based packages)" options={chapters} selected={scopeChapters} onChange={setScopeChapters} />

      <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
        <input type="checkbox" checked={includesVideo} onChange={(e) => setIncludesVideo(e.target.checked)} />
        Includes recorded-lecture video access (off for test-only packages)
      </label>

      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Creating..." : "Create package"}
      </button>
    </form>
  );
}

function PlanRow({ plan, onChanged }) {
  async function toggleActive() {
    await ceephysicsApi.patch(`/admin/plans/${plan.id}/`, { is_active: !plan.is_active });
    onChanged();
  }

  const typeLabel = PACKAGE_TYPES.find((t) => t.value === plan.package_type)?.label || plan.package_type;
  const scopeLabel = plan.scope_course_name
    ? `Course: ${plan.scope_course_name}`
    : (plan.scope_units?.length || plan.scope_chapters?.length)
      ? `${plan.scope_units?.length || 0} unit(s), ${plan.scope_chapters?.length || 0} chapter(s)`
      : "Full access (unscoped)";

  return (
    <div className="hm-card flex items-center justify-between p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">{plan.name}</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          {typeLabel} · {plan.price === null ? "Price not set" : `Rs. ${plan.price}`} · {plan.duration_days ? `${plan.duration_days} days` : "Lifetime"}
          {!plan.includes_video_access && " · No video access"}
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">{scopeLabel}</p>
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
      await ceephysicsUploadFields("/admin/payment-methods/", "POST", {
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
    await ceephysicsApi.patch(`/admin/payment-methods/${method.id}/`, { is_active: !method.is_active });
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
  const [courses, setCourses] = useState([]);
  const [units, setUnits] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([
      ceephysicsApi.get("/admin/plans/"),
      ceephysicsApi.get("/admin/payment-methods/"),
      ceephysicsApi.get("/admin/courses/"),
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ])
      .then(([p, m, c, u, ch]) => { setPlans(p); setMethods(m); setCourses(c); setUnits(u); setChapters(ch); })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  if (loading) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Courses & Packages</h1>
        <PlanForm courses={courses} units={units} chapters={chapters} onCreated={load} />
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

export default function CeePhysicsPlansPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <PlansContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
