"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

function TestimonialForm({ onCreated }) {
  const [studentName, setStudentName] = useState("");
  const [gradeOrBatch, setGradeOrBatch] = useState("");
  const [quote, setQuote] = useState("");
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsUploadFields("/admin/testimonials/", "POST", {
        student_name: studentName, grade_or_batch: gradeOrBatch, quote,
        is_approved: "false", is_active: "true",
        ...(photo ? { photo } : {}),
      });
      setStudentName(""); setGradeOrBatch(""); setQuote(""); setPhoto(null);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't add the testimonial.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Add a testimonial</p>
      <p className="text-xs text-[var(--color-text-muted)]">
        Only genuine, attributable student testimonials -- never fabricated. New entries start unapproved and
        hidden from the public website until explicitly approved below.
      </p>
      <input required value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Student name" className="hm-input" />
      <input value={gradeOrBatch} onChange={(e) => setGradeOrBatch(e.target.value)} placeholder='Grade / batch (e.g. "Grade XII, 2025 batch")' className="hm-input" />
      <textarea required value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="The testimonial itself" rows={3} className="hm-input" />
      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Photo (optional)</label>
        <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="text-xs" />
      </div>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Adding..." : "Add testimonial"}
      </button>
    </form>
  );
}

function TestimonialRow({ testimonial, onChanged }) {
  async function toggle(field) {
    await ceephysicsApi.patch(`/admin/testimonials/${testimonial.id}/`, { [field]: !testimonial[field] });
    onChanged();
  }

  async function remove() {
    if (!confirm(`Delete this testimonial from ${testimonial.student_name}? This cannot be undone.`)) return;
    await ceephysicsApi.del(`/admin/testimonials/${testimonial.id}/`);
    onChanged();
  }

  return (
    <div className="hm-card flex items-start justify-between gap-3 p-4">
      <div className="flex items-start gap-3">
        {testimonial.photo ? (
          /* eslint-disable-next-line @next/next/no-img-element -- plain MEDIA storage */
          <img src={testimonial.photo} alt="" className="h-12 w-12 flex-none rounded-full object-cover" />
        ) : (
          <div className="h-12 w-12 flex-none rounded-full bg-[var(--color-border)]" />
        )}
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{testimonial.student_name} {testimonial.grade_or_batch && <span className="text-[var(--color-text-muted)]">({testimonial.grade_or_batch})</span>}</p>
          <p className="text-xs text-[var(--color-text-muted)]">&ldquo;{testimonial.quote}&rdquo;</p>
        </div>
      </div>
      <div className="flex flex-none flex-col items-end gap-2">
        <div className="flex gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${testimonial.is_approved ? "bg-brand-green-light text-brand-green" : "bg-amber-100 text-amber-800"}`}>
            {testimonial.is_approved ? "Approved" : "Pending approval"}
          </span>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${testimonial.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
            {testimonial.is_active ? "Visible" : "Hidden"}
          </span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => toggle("is_approved")} className="hm-btn-outline text-xs">{testimonial.is_approved ? "Unapprove" : "Approve"}</button>
          <button onClick={() => toggle("is_active")} className="hm-btn-outline text-xs">{testimonial.is_active ? "Hide" : "Show"}</button>
          <button onClick={remove} className="hm-btn-outline text-xs text-brand-red">Delete</button>
        </div>
      </div>
    </div>
  );
}

function ScreenshotForm({ onCreated }) {
  const [caption, setCaption] = useState("");
  const [image, setImage] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!image) { setError("An image is required."); return; }
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsUploadFields("/admin/app-screenshots/", "POST", { caption, is_active: "true", image });
      setCaption(""); setImage(null);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't add the screenshot.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Add an app preview screenshot</p>
      <p className="text-xs text-[var(--color-text-muted)]">
        Genuine Android-app screenshots only -- no mockups, and no private student information or protected
        content visible in the capture.
      </p>
      <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional)" className="hm-input" />
      <input required type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] || null)} className="text-xs" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Adding..." : "Add screenshot"}
      </button>
    </form>
  );
}

function ScreenshotRow({ screenshot, onChanged }) {
  async function toggleActive() {
    await ceephysicsApi.patch(`/admin/app-screenshots/${screenshot.id}/`, { is_active: !screenshot.is_active });
    onChanged();
  }

  async function remove() {
    if (!confirm("Delete this screenshot? This cannot be undone.")) return;
    await ceephysicsApi.del(`/admin/app-screenshots/${screenshot.id}/`);
    onChanged();
  }

  return (
    <div className="hm-card flex items-center gap-3 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- plain MEDIA storage */}
      <img src={screenshot.image} alt={screenshot.caption} className="h-20 w-20 flex-none rounded-lg border border-[var(--color-border)] object-cover" />
      <div className="flex-1">
        <p className="text-sm text-[var(--color-text)]">{screenshot.caption || "Untitled"}</p>
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${screenshot.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
          {screenshot.is_active ? "Visible" : "Hidden"}
        </span>
      </div>
      <div className="flex flex-none gap-2">
        <button onClick={toggleActive} className="hm-btn-outline text-xs">{screenshot.is_active ? "Hide" : "Show"}</button>
        <button onClick={remove} className="hm-btn-outline text-xs text-brand-red">Delete</button>
      </div>
    </div>
  );
}

function WebsiteContentPageBody() {
  const [testimonials, setTestimonials] = useState([]);
  const [screenshots, setScreenshots] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([ceephysicsApi.get("/admin/testimonials/"), ceephysicsApi.get("/admin/app-screenshots/")])
      .then(([t, s]) => { setTestimonials(t); setScreenshots(s); })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  if (loading) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Website Content</h1>
        <p className="text-xs text-[var(--color-text-muted)]">
          Testimonials and genuine app-preview screenshots for the public website. Faculty profile, support
          contact, promotional video and Play Store link are on the <a href="/ceephysics/settings" className="font-semibold text-brand-blue">Faculty & Support Info</a> page.
          Course marketing descriptions are edited on each course in <a href="/ceephysics/lectures" className="font-semibold text-brand-blue">Courses & Lectures</a>, and promotional
          offers on the <a href="/ceephysics/offers" className="font-semibold text-brand-blue">Offers</a> page.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Testimonials</h2>
        <TestimonialForm onCreated={load} />
        {testimonials.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">None yet.</p>
        ) : (
          testimonials.map((t) => <TestimonialRow key={t.id} testimonial={t} onChanged={load} />)
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-[var(--color-text)]">App preview screenshots</h2>
        <ScreenshotForm onCreated={load} />
        {screenshots.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">None yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {screenshots.map((s) => <ScreenshotRow key={s.id} screenshot={s} onChanged={load} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CeePhysicsWebsiteContentPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <WebsiteContentPageBody />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
