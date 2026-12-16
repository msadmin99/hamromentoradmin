"use client";

import { useEffect, useMemo, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

// v2.1 (C01-C100): exactly two real commercial packages. The legacy
// scope_course/scope_units/scope_chapters fields still exist on the
// backend model (C82, kept for internal flexibility) but neither real
// package uses them -- this UI only exposes the actual v2.1 mechanism,
// explicit admin-curated lecture membership (scope_lectures, C14).
// G12-CP04: grade_xii is a third, fully independent package type --
// never lecture-scoped via scope_lectures (its own entitlement check,
// has_active_access(user, package_type='grade_xii'), ignores scope
// entirely), so the LecturePicker below is hidden for it. Its expiry
// is the plan's own fixed_expiry_at (an absolute date every purchaser
// shares, e.g. the NEB exam date) rather than a per-purchase
// duration_days window.
const PACKAGE_TYPES = [
  { value: "complete", label: "Complete Physics" },
  { value: "crash", label: "Crash Course" },
  { value: "grade_xii", label: "Grade-XII Physics" },
];

function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildLectureGroups(courses, subjects, units, chapters, lectures) {
  const courseById = Object.fromEntries(courses.map((c) => [c.id, c]));
  const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]));
  const unitById = Object.fromEntries(units.map((u) => [u.id, u]));

  const byChapter = new Map();
  for (const lecture of lectures) {
    if (!byChapter.has(lecture.chapter)) byChapter.set(lecture.chapter, []);
    byChapter.get(lecture.chapter).push(lecture);
  }

  const groups = [];
  for (const chapter of chapters) {
    const lecturesHere = (byChapter.get(chapter.id) || []).slice().sort((a, b) => a.order - b.order);
    if (lecturesHere.length === 0) continue;
    const unit = unitById[chapter.unit];
    const subject = unit ? subjectById[unit.subject] : null;
    const course = subject ? courseById[subject.course] : null;
    const label = [course?.name, subject?.name, unit?.name, chapter.name].filter(Boolean).join(" › ");
    groups.push({
      chapterId: chapter.id,
      label,
      lectures: lecturesHere,
      order: [course?.order ?? 0, unit?.order ?? 0, chapter.order ?? 0],
    });
  }
  groups.sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1] || a.order[2] - b.order[2]);
  return groups;
}

/** Lecture membership picker (v2.1 §3/C14): the real mechanism behind
 * both packages -- grouped by the existing Course > Subject > Unit >
 * Chapter hierarchy so an admin can find a lecture without needing its
 * database id, and a shared recording can be checked into both
 * packages at once (no duplicate upload, C12). */
function LecturePicker({ groups, selected, onChange }) {
  const [query, setQuery] = useState("");
  const [openChapter, setOpenChapter] = useState(null);

  function toggleLecture(id) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  const filteredGroups = query.trim()
    ? groups
        .map((g) => ({
          ...g,
          lectures: g.lectures.filter((l) => l.title.toLowerCase().includes(query.trim().toLowerCase())),
        }))
        .filter((g) => g.lectures.length > 0)
    : groups;

  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">
        Lecture membership ({selected.length} selected)
      </label>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search lectures..."
        className="hm-input mb-2 text-xs"
      />
      <div className="flex max-h-80 flex-col gap-1 overflow-y-auto rounded-lg border border-[var(--color-border)] p-2">
        {filteredGroups.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">No lectures match.</p>}
        {filteredGroups.map((g) => {
          const selectedHere = g.lectures.filter((l) => selected.includes(l.id)).length;
          const isOpen = openChapter === g.chapterId || !!query.trim();
          return (
            <div key={g.chapterId} className="border-b border-[var(--color-border)] pb-1 last:border-0">
              <button
                type="button"
                onClick={() => setOpenChapter(isOpen ? null : g.chapterId)}
                className="flex w-full items-center justify-between py-1 text-left text-xs font-semibold text-[var(--color-text)]"
              >
                <span>{g.label}</span>
                <span className="text-[10px] text-[var(--color-text-muted)]">{selectedHere}/{g.lectures.length}</span>
              </button>
              {isOpen && (
                <div className="flex flex-col gap-1 pl-2">
                  {g.lectures.map((l) => (
                    <label key={l.id} className="flex items-center gap-2 text-xs text-[var(--color-text)]">
                      <input type="checkbox" checked={selected.includes(l.id)} onChange={() => toggleLecture(l.id)} />
                      {l.title}
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DiscountPreview({ price, originalPrice }) {
  const p = parseFloat(price);
  const op = parseFloat(originalPrice);
  if (!originalPrice || Number.isNaN(op) || Number.isNaN(p) || op <= p) return null;
  const percent = Math.round(((op - p) / op) * 100);
  return (
    <p className="text-xs font-semibold text-brand-green">
      Will show as Rs. {op} <span className="line-through opacity-60">struck through</span> → Rs. {p} ({percent}% off)
    </p>
  );
}

function PlanForm({ lectureGroups, onCreated }) {
  const [name, setName] = useState("");
  const [packageType, setPackageType] = useState("complete");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [scopeLectures, setScopeLectures] = useState([]);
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
        original_price: originalPrice === "" ? null : originalPrice,
        duration_days: durationDays ? Number(durationDays) : null,
        is_active: true,
        scope_lectures: scopeLectures,
        includes_video_access: includesVideo,
      });
      setName(""); setPrice(""); setOriginalPrice(""); setDurationDays(""); setScopeLectures([]);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the package.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New package</p>
      <p className="text-xs text-[var(--color-text-muted)]">
        v2.1 permits exactly these two commercial package types. The real Complete Physics and
        Crash Course rows are normally already seeded below -- only create another here if a
        third package has been explicitly owner-approved.
      </p>
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="hm-input" />

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Package type</label>
        <select value={packageType} onChange={(e) => setPackageType(e.target.value)} className="hm-input">
          {PACKAGE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price in NPR (leave blank until decided -- cannot be purchased without one)" className="hm-input" />
      <input
        type="number" step="0.01" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)}
        placeholder="Original price (optional -- shown struck through for a discount, must be higher than price)"
        className="hm-input"
      />
      <DiscountPreview price={price} originalPrice={originalPrice} />

      {packageType === "grade_xii" ? (
        <p className="text-xs text-[var(--color-text-muted)]">
          Grade-XII Physics has no lecture-membership scope and no rolling duration -- it grants its
          own independent entitlement outright, expiring on the absolute exam date set after creating
          it (edit this package below once created).
        </p>
      ) : (
        <>
          <input type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} placeholder="Duration in days (blank = lifetime)" className="hm-input" />
          <LecturePicker groups={lectureGroups} selected={scopeLectures} onChange={setScopeLectures} />
          <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
            <input type="checkbox" checked={includesVideo} onChange={(e) => setIncludesVideo(e.target.checked)} />
            Includes recorded-lecture video access
          </label>
        </>
      )}

      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Creating..." : "Create package"}
      </button>
    </form>
  );
}

function PlanRow({ plan, lectureGroups, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(plan.price ?? "");
  const [originalPrice, setOriginalPrice] = useState(plan.original_price ?? "");
  const [upgradePrice, setUpgradePrice] = useState(plan.upgrade_price ?? "");
  const [renewalPrice, setRenewalPrice] = useState(plan.renewal_price ?? "");
  const [durationDays, setDurationDays] = useState(plan.duration_days ?? "");
  const [fixedExpiryAt, setFixedExpiryAt] = useState(toDatetimeLocalValue(plan.fixed_expiry_at));
  const [expiryConfirmed, setExpiryConfirmed] = useState(plan.grade_xii_expiry_confirmed);
  const [includesVideo, setIncludesVideo] = useState(plan.includes_video_access);
  const [scopeLectures, setScopeLectures] = useState(plan.scope_lectures || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const isGradeXii = plan.package_type === "grade_xii";
  const expiryIsReal = Boolean(plan.fixed_expiry_at) && new Date(plan.fixed_expiry_at) > new Date() && plan.grade_xii_expiry_confirmed;

  async function toggleActive() {
    await ceephysicsApi.patch(`/admin/plans/${plan.id}/`, { is_active: !plan.is_active });
    onChanged();
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch(`/admin/plans/${plan.id}/`, {
        price: price === "" ? null : price,
        original_price: originalPrice === "" ? null : originalPrice,
        upgrade_price: upgradePrice === "" ? null : upgradePrice,
        renewal_price: renewalPrice === "" ? null : renewalPrice,
        ...(isGradeXii
          ? {
              fixed_expiry_at: fixedExpiryAt ? new Date(fixedExpiryAt).toISOString() : null,
              grade_xii_expiry_confirmed: expiryConfirmed,
            }
          : {
              duration_days: durationDays === "" ? null : Number(durationDays),
              includes_video_access: includesVideo,
              scope_lectures: scopeLectures,
            }),
      });
      // The backend always clears grade_xii_expiry_confirmed whenever
      // the date itself changes in the same request (deliberately --
      // see SubscriptionPlan.grade_xii_expiry_confirmed) -- resync from
      // its real response rather than trusting the checkbox we sent.
      if (isGradeXii) setExpiryConfirmed(updated.grade_xii_expiry_confirmed);
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't save changes.");
    } finally {
      setSaving(false);
    }
  }

  const typeLabel = PACKAGE_TYPES.find((t) => t.value === plan.package_type)?.label || plan.package_type;

  return (
    <div className="hm-card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{plan.name}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {typeLabel} ·{" "}
            {plan.price === null ? "Price not set" : (
              plan.discount_percent != null ? (
                <>
                  <span className="line-through opacity-60">Rs. {plan.original_price}</span>{" "}
                  <span className="font-semibold text-brand-green">Rs. {plan.price} ({plan.discount_percent}% off)</span>
                </>
              ) : `Rs. ${plan.price}`
            )}{" "}
            ·{" "}
            {isGradeXii
              ? (plan.fixed_expiry_at ? `Expires ${new Date(plan.fixed_expiry_at).toLocaleDateString()}` : "No expiry date set yet")
              : (plan.duration_days ? `${plan.duration_days} days` : "Lifetime")}
            {!isGradeXii && !plan.includes_video_access && " · No video access"}
            {plan.upgrade_price !== null && ` · Upgrade: Rs. ${plan.upgrade_price}`}
          </p>
          {!isGradeXii && (
            <p className="text-xs text-[var(--color-text-muted)]">
              {(plan.scope_lecture_titles || []).length} lecture(s) in this package
            </p>
          )}
          {isGradeXii && (
            <p className={`text-xs font-semibold ${expiryIsReal ? "text-brand-green" : "text-amber-700"}`}>
              {expiryIsReal ? "Real enrollment date confirmed -- paid enrollment is enabled." : "⚠ Not confirmed -- real paid enrollment stays disabled until a real date is set and confirmed."}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${plan.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
            {plan.is_active ? "Active" : "Hidden"}
          </span>
          <button onClick={toggleActive} className="hm-btn-outline text-xs">{plan.is_active ? "Hide" : "Show"}</button>
          <button onClick={() => setEditing((v) => !v)} className="hm-btn-outline text-xs">{editing ? "Close" : "Edit"}</button>
        </div>
      </div>

      {editing && (
        <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-3">
          <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price in NPR" className="hm-input" />
          <input
            type="number" step="0.01" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)}
            placeholder="Original price (optional -- shown struck through for a discount, must be higher than price)"
            className="hm-input"
          />
          <DiscountPreview price={price} originalPrice={originalPrice} />
          <input
            type="number" step="0.01" value={upgradePrice} onChange={(e) => setUpgradePrice(e.target.value)}
            placeholder="Upgrade price (for a student who already holds a different active package; blank = upgrading not offered)"
            className="hm-input"
          />
          <input
            type="number" step="0.01" value={renewalPrice} onChange={(e) => setRenewalPrice(e.target.value)}
            placeholder="Renewal price (blank = same as price)"
            className="hm-input"
          />
          {isGradeXii ? (
            <div className="flex flex-col gap-2">
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">
                Absolute examination expiry (every purchaser shares this exact date -- never hardcode it, set it here)
              </label>
              <input type="datetime-local" value={fixedExpiryAt} onChange={(e) => setFixedExpiryAt(e.target.value)} className="hm-input" />
              <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
                <input type="checkbox" checked={expiryConfirmed} onChange={(e) => setExpiryConfirmed(e.target.checked)} />
                This is the real, owner-confirmed examination date -- not a placeholder.
              </label>
              <p className="text-xs text-[var(--color-text-muted)]">
                Real paid enrollment stays disabled until this is checked. Changing the date above always clears this
                checkbox again (even in the same save) -- confirming is always its own deliberate step.
              </p>
            </div>
          ) : (
            <>
              <input type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} placeholder="Duration in days (blank = lifetime)" className="hm-input" />
              <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
                <input type="checkbox" checked={includesVideo} onChange={(e) => setIncludesVideo(e.target.checked)} />
                Includes recorded-lecture video access
              </label>
              <LecturePicker groups={lectureGroups} selected={scopeLectures} onChange={setScopeLectures} />
            </>
          )}
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      )}
    </div>
  );
}

function PaymentMethodForm({ onCreated }) {
  const [name, setName] = useState("Bank QR");
  const [instructions, setInstructions] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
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
        bank_name: bankName, account_holder_name: accountHolderName, account_number: accountNumber,
        ...(qrImage ? { qr_code_image: qrImage } : {}),
      });
      setName("Bank QR"); setInstructions(""); setBankName(""); setAccountHolderName(""); setAccountNumber(""); setQrImage(null);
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
      <p className="text-xs text-[var(--color-text-muted)]">
        CEE Physics accepts payment exclusively through the company Bank QR with manual admin verification -- do not
        create a dedicated eSewa/Khalti/wallet method here. Normally there is exactly one real Bank QR row below;
        only create another if the owner has explicitly approved a second one.
      </p>
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (e.g. Bank QR)" className="hm-input" />
      <textarea required value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Instructions shown to students" rows={2} className="hm-input" />
      <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Bank name" className="hm-input" />
      <input value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} placeholder="Account holder name" className="hm-input" />
      <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="Bank account number" className="hm-input" />
      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Bank QR image</label>
        <input type="file" accept="image/*" onChange={(e) => setQrImage(e.target.files?.[0] || null)} className="text-xs" />
      </div>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Creating..." : "Create payment method"}
      </button>
    </form>
  );
}

function PaymentMethodRow({ method, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [bankName, setBankName] = useState(method.bank_name || "");
  const [accountHolderName, setAccountHolderName] = useState(method.account_holder_name || "");
  const [accountNumber, setAccountNumber] = useState(method.account_number || "");
  const [instructions, setInstructions] = useState(method.instructions || "");
  const [qrImage, setQrImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isConfigured = Boolean(method.bank_name && method.account_holder_name && method.account_number && method.qr_code_image);

  async function toggleActive() {
    await ceephysicsApi.patch(`/admin/payment-methods/${method.id}/`, { is_active: !method.is_active });
    onChanged();
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      await ceephysicsUploadFields(`/admin/payment-methods/${method.id}/`, "PATCH", {
        bank_name: bankName, account_holder_name: accountHolderName, account_number: accountNumber,
        instructions,
        ...(qrImage ? { qr_code_image: qrImage } : {}),
      });
      setEditing(false);
      setQrImage(null);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't save changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="hm-card flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-3">
          {method.qr_code_image ? (
            /* eslint-disable-next-line @next/next/no-img-element -- plain MEDIA storage, not a signed URL */
            <img src={method.qr_code_image} alt="Bank QR" className="h-16 w-16 flex-none rounded-lg border border-[var(--color-border)] object-contain" />
          ) : (
            <div className="h-16 w-16 flex-none rounded-lg border border-dashed border-[var(--color-border)]" />
          )}
          <div>
            <p className="text-sm font-semibold text-[var(--color-text)]">{method.name}</p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {method.bank_name || "Bank name not set"} · {method.account_holder_name || "Account holder not set"} · {method.account_number || "Account number not set"}
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">{method.instructions}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${method.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
            {method.is_active ? "Active" : "Hidden"}
          </span>
          <button onClick={toggleActive} className="hm-btn-outline text-xs">{method.is_active ? "Hide" : "Show"}</button>
          <button onClick={() => setEditing((v) => !v)} className="hm-btn-outline text-xs">{editing ? "Close" : "Edit"}</button>
        </div>
      </div>

      {method.is_active && !isConfigured && (
        <p className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-800">
          ⚠ Setup required -- bank name, account holder name, account number and a real QR image must all be set
          before real payment collection should go live. Students will see a payment-unavailable state until then.
        </p>
      )}

      {editing && (
        <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-3">
          <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Bank name" className="hm-input" />
          <input value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} placeholder="Account holder name" className="hm-input" />
          <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="Bank account number" className="hm-input" />
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Instructions shown to students" rows={2} className="hm-input" />
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Replace Bank QR image</label>
            <input type="file" accept="image/*" onChange={(e) => setQrImage(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      )}
    </div>
  );
}

function PlansContent() {
  const [plans, setPlans] = useState([]);
  const [methods, setMethods] = useState([]);
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [units, setUnits] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([
      ceephysicsApi.get("/admin/plans/"),
      ceephysicsApi.get("/admin/payment-methods/"),
      ceephysicsApi.get("/admin/courses/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-chapters/"),
      ceephysicsApi.get("/admin/lectures/"),
    ])
      .then(([p, m, c, s, u, ch, l]) => {
        setPlans(p); setMethods(m); setCourses(c); setSubjects(s); setUnits(u); setChapters(ch); setLectures(l);
      })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  const lectureGroups = useMemo(
    () => buildLectureGroups(courses, subjects, units, chapters, lectures),
    [courses, subjects, units, chapters, lectures],
  );

  if (loading) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Courses & Packages</h1>
        <p className="text-xs text-[var(--color-text-muted)]">
          Complete Physics and Crash Course (v2.1) -- each grants exactly the lectures selected
          below. QBank and QAD are a common library included identically with either package and
          are never configured here.
        </p>
        <PlanForm lectureGroups={lectureGroups} onCreated={load} />
        {plans.map((p) => <PlanRow key={p.id} plan={p} lectureGroups={lectureGroups} onChanged={load} />)}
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
