"use client";

import { useEffect, useRef, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

const FIELDS = [
  { key: "product_name", label: "Product name" },
  { key: "faculty_name", label: "Faculty name" },
  { key: "legal_owner", label: "Legal owner" },
  { key: "support_email", label: "Support email" },
  { key: "support_phone", label: "Support phone (digits only, no country code)" },
  { key: "website_domain", label: "Public website domain" },
  { key: "admin_domain", label: "Central admin domain" },
];

const FACULTY_IDENTITY_FIELDS = [
  { key: "faculty_identity", label: "Faculty identity code (e.g. P-MS)" },
  { key: "designation", label: "Designation" },
  { key: "secondary_designation", label: "Secondary designation" },
  { key: "organization", label: "Organization" },
];

const FACULTY_TEXT_FIELDS = [
  { key: "professional_introduction", label: "Professional introduction" },
  { key: "academic_qualifications", label: "Academic qualifications" },
  { key: "teaching_experience", label: "Teaching experience (one entry per line)" },
  { key: "teaching_philosophy", label: "Teaching philosophy" },
];

const FACULTY_SOCIAL_FIELDS = [
  { key: "social_facebook_url", label: "Facebook URL" },
  { key: "social_youtube_url", label: "YouTube URL" },
  { key: "social_instagram_url", label: "Instagram URL" },
];

const WEBSITE_CONTENT_FIELDS = [
  { key: "promotional_video_url", label: "Promotional video URL (leave blank to hide this section)" },
  { key: "play_store_url", label: "Official Play Store URL (leave blank until actually published)" },
];

function FacultyProfileSection({ settings, setSettings }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const updated = await ceephysicsUploadFields("/admin/site-settings/", "PATCH", { faculty_photo: file });
      setSettings((s) => ({ ...s, faculty_photo: updated.faculty_photo }));
    } catch (err) {
      setUploadError(err.message || "Photo upload failed.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="hm-card flex max-w-lg flex-col gap-3 p-4">
      <h2 className="text-sm font-bold text-[var(--color-text)]">Faculty profile</h2>
      <p className="text-xs text-[var(--color-text-muted)]">
        Shown on the public website&apos;s Faculty page and the app&apos;s Faculty screen.
      </p>

      <div className="flex items-center gap-3">
        {settings.faculty_photo ? (
          <img src={settings.faculty_photo} alt="" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <div className="h-16 w-16 rounded-full bg-[var(--color-border)]" />
        )}
        <div>
          <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoChange} disabled={uploading} />
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{uploading ? "Uploading..." : "Upload or replace photo"}</p>
          {uploadError && <p className="text-xs font-medium text-brand-red">{uploadError}</p>}
        </div>
      </div>

      {FACULTY_IDENTITY_FIELDS.map((field) => (
        <div key={field.key}>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{field.label}</label>
          <input
            value={settings[field.key] ?? ""}
            onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
            className="hm-input"
          />
        </div>
      ))}

      {FACULTY_TEXT_FIELDS.map((field) => (
        <div key={field.key}>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{field.label}</label>
          <textarea
            rows={3}
            value={settings[field.key] ?? ""}
            onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
            className="hm-input"
          />
        </div>
      ))}

      {FACULTY_SOCIAL_FIELDS.map((field) => (
        <div key={field.key}>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{field.label}</label>
          <input
            value={settings[field.key] ?? ""}
            onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
            className="hm-input"
            placeholder="Leave blank to hide this link"
          />
        </div>
      ))}
    </div>
  );
}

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

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="hm-card flex max-w-lg flex-col gap-3 p-4">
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
        </div>

        {/* The photo uploads immediately on selection (its own request,
            see FacultyProfileSection) -- everything else here is plain
            state, saved by this same form's one submit button below. */}
        <FacultyProfileSection settings={settings} setSettings={setSettings} />

        <div className="hm-card flex max-w-lg flex-col gap-3 p-4">
          <h2 className="text-sm font-bold text-[var(--color-text)]">Website content: app & promo</h2>
          <label className="flex items-center gap-2 text-sm text-[var(--color-text)]">
            <input
              type="checkbox" checked={settings.android_app_available}
              onChange={(e) => setSettings({ ...settings, android_app_available: e.target.checked })}
            />
            Android app is available (shows the download section on the website)
          </label>
          {WEBSITE_CONTENT_FIELDS.map((field) => (
            <div key={field.key}>
              <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{field.label}</label>
              <input
                value={settings[field.key] ?? ""}
                onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
                className="hm-input"
              />
            </div>
          ))}
          <p className="text-xs text-[var(--color-text-muted)]">
            Testimonials and app preview screenshots are managed on the <a href="/ceephysics/website-content" className="font-semibold text-brand-blue">Website Content</a> page.
          </p>
        </div>

        {error && <p className="max-w-lg rounded-lg bg-brand-red-light px-3 py-2 text-xs font-medium text-brand-red">{error}</p>}
        {savedAt && !error && <p className="text-xs font-medium text-green-700">Saved at {savedAt.toLocaleTimeString()}.</p>}

        <button type="submit" disabled={saving} className="hm-btn-primary self-start">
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
