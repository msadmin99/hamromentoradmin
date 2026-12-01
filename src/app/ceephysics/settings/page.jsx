"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const FIELDS = [
  { key: "product_name", label: "Product name" },
  { key: "faculty_name", label: "Faculty name" },
  { key: "legal_owner", label: "Legal owner" },
  { key: "support_email", label: "Support email" },
  { key: "support_phone", label: "Support phone (digits only, no country code)" },
  { key: "website_domain", label: "Public website domain" },
  { key: "admin_domain", label: "Central admin domain" },
];

function SettingsForm() {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    ceephysicsApi
      .get("/admin/site-settings/")
      .then(setSettings)
      .catch((err) => setError(err.message || "Couldn't load settings."));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updated = await ceephysicsApi.patch("/admin/site-settings/", settings);
      setSettings(updated);
      setSavedAt(new Date());
    } catch (err) {
      setError(err.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  if (!settings) return <p className="p-6 text-sm text-[var(--color-text-muted)]">{error || "Loading..."}</p>;

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Faculty & Support Info</h1>
      <p className="text-xs text-[var(--color-text-muted)]">
        These values appear live on the public website and app -- no code change or redeploy needed to update them.
      </p>

      <form onSubmit={handleSubmit} className="hm-card flex max-w-lg flex-col gap-3 p-4">
        {FIELDS.map((field) => (
          <div key={field.key}>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{field.label}</label>
            <input
              value={settings[field.key] ?? ""}
              onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
              className="hm-input"
            />
          </div>
        ))}

        <label className="mt-1 flex items-center gap-2 text-sm text-[var(--color-text)]">
          <input
            type="checkbox"
            checked={settings.support_phone_has_whatsapp}
            onChange={(e) => setSettings({ ...settings, support_phone_has_whatsapp: e.target.checked })}
          />
          This number is registered with WhatsApp
        </label>

        {error && <p className="rounded-lg bg-brand-red-light px-3 py-2 text-xs font-medium text-brand-red">{error}</p>}
        {savedAt && !error && <p className="text-xs font-medium text-green-700">Saved at {savedAt.toLocaleTimeString()}.</p>}

        <button type="submit" disabled={saving} className="hm-btn-primary mt-2 self-start">
          {saving ? "Saving..." : "Save changes"}
        </button>
      </form>
    </div>
  );
}

export default function CeePhysicsSettingsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <SettingsForm />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
