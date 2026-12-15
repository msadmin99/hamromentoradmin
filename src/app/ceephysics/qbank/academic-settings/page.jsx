"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import QbankNav from "@/components/ceephysics/QbankNav";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// QB-008 (CP-QB02): the one authoritative, admin-editable home for
// QBank academic configuration -- previously these were either
// hardcoded in multiple places (the explanation depth default was a
// literal string in the mobile app; practice scoring was just each
// Question's own marks/negative_marks model defaults) or didn't exist
// at all (there was no examination-mode scoring configuration
// anywhere). Backend: qbank.models.AcademicSettings (a singleton row),
// api/admin_qbank_views.py's AcademicSettingsAdminView.

const DEPTH_OPTIONS = [
  { value: "quick_revision", label: "Quick" },
  { value: "detailed_learning", label: "Detailed (recommended default)" },
  { value: "deep_learning", label: "Deep" },
];

function DecimalField({ label, value, onChange, placeholder, help }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-[var(--color-text)]">{label}</span>
      <input
        type="number"
        step="0.01"
        min="0"
        className="hm-input w-40"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {help && <span className="text-[11px] text-[var(--color-text-muted)]">{help}</span>}
    </label>
  );
}

function AcademicSettingsContent() {
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    ceephysicsApi.get("/admin/qbank/academic-settings/").then((data) => {
      setSettings(data);
      setForm({
        default_explanation_depth: data.default_explanation_depth,
        practice_correct_marks: data.practice_correct_marks,
        practice_incorrect_marks: data.practice_incorrect_marks,
        exam_correct_marks: data.exam_correct_marks ?? "",
        exam_incorrect_marks: data.exam_incorrect_marks ?? "",
        exam_unattempted_marks: data.exam_unattempted_marks,
      });
      setLoading(false);
    });
  }, []);

  async function save() {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const payload = {
        default_explanation_depth: form.default_explanation_depth,
        practice_correct_marks: form.practice_correct_marks,
        practice_incorrect_marks: form.practice_incorrect_marks,
        // Blank means "use each question's own marks/negative_marks" --
        // explicitly sent as null, never a guessed/invented default.
        exam_correct_marks: form.exam_correct_marks === "" ? null : form.exam_correct_marks,
        exam_incorrect_marks: form.exam_incorrect_marks === "" ? null : form.exam_incorrect_marks,
        exam_unattempted_marks: form.exam_unattempted_marks,
      };
      const updated = await ceephysicsApi.patch("/admin/qbank/academic-settings/", payload);
      setSettings(updated);
      setSaved(true);
    } catch (err) {
      setError(err.message || "Couldn't save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !form) {
    return <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>;
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <section className="hm-card flex flex-col gap-3 p-4">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Explanation depth</h2>
        <p className="text-xs text-[var(--color-text-muted)]">
          The depth mode (Quick / Detailed / Deep) every practice session starts in for a question that has
          structured explanation_blocks. A student can still switch depth manually for that question; this
          only sets the starting point.
        </p>
        <select
          className="hm-input w-64"
          value={form.default_explanation_depth}
          onChange={(e) => setForm({ ...form, default_explanation_depth: e.target.value })}
        >
          {DEPTH_OPTIONS.map((d) => (
            <option key={d.value} value={d.value}>{d.label}</option>
          ))}
        </select>
      </section>

      <section className="hm-card flex flex-col gap-3 p-4">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Practice-mode scoring (default for new questions)</h2>
        <p className="text-xs text-[var(--color-text-muted)]">
          Applied only when creating a <em>new</em> question that doesn&apos;t explicitly set its own marks/
          negative marks -- existing questions keep whatever they already have. A question&apos;s own marks
          field (editable per-question in the Question Library) always takes precedence over this default.
        </p>
        <div className="flex gap-6">
          <DecimalField
            label="Correct answer"
            value={form.practice_correct_marks}
            onChange={(v) => setForm({ ...form, practice_correct_marks: v })}
          />
          <DecimalField
            label="Incorrect answer (deduction)"
            value={form.practice_incorrect_marks}
            onChange={(v) => setForm({ ...form, practice_incorrect_marks: v })}
            help="A positive number, e.g. 0.25 means minus 0.25 -- never enter a negative value here."
          />
        </div>
      </section>

      <section className="hm-card flex flex-col gap-3 p-4">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Examination-mode scoring (Grade-XII Test Mode)</h2>
        <p className="text-xs text-[var(--color-text-muted)]">
          Leave Correct/Incorrect blank to use each question&apos;s own marks/negative marks (today&apos;s
          behavior -- no penalty is set here by default). Set a value to apply one flat mark/deduction to
          every question in an exam attempt instead, regardless of that question&apos;s own marks field.
          Already-submitted attempts are never recalculated when you change this.
        </p>
        <div className="flex flex-wrap gap-6">
          <DecimalField
            label="Correct answer"
            value={form.exam_correct_marks}
            onChange={(v) => setForm({ ...form, exam_correct_marks: v })}
            placeholder="use question's own marks"
          />
          <DecimalField
            label="Incorrect answer (deduction)"
            value={form.exam_incorrect_marks}
            onChange={(v) => setForm({ ...form, exam_incorrect_marks: v })}
            placeholder="use question's own negative_marks"
            help="A positive deduction value -- never negative."
          />
          <DecimalField
            label="Unattempted"
            value={form.exam_unattempted_marks}
            onChange={(v) => setForm({ ...form, exam_unattempted_marks: v })}
          />
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={saving} className="hm-btn-primary text-xs">
          {saving ? "Saving..." : "Save settings"}
        </button>
        {saved && <span className="text-xs font-semibold text-brand-green">Saved.</span>}
        {error && <span className="text-xs font-semibold text-brand-red">{error}</span>}
        {settings?.updated_at && (
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Last updated {new Date(settings.updated_at).toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
}

function AcademicSettingsPageContent() {
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <QbankNav />
      <h1 className="text-lg font-bold text-[var(--color-text)]">Academic Settings</h1>
      <AcademicSettingsContent />
    </div>
  );
}

export default function QbankAcademicSettingsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <AcademicSettingsPageContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
