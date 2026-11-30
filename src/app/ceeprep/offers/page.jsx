"use client";

import { useEffect, useState } from "react";
import RequireCeePrepStaff from "@/components/ceeprep/RequireCeePrepStaff";
import CeePrepShell from "@/components/ceeprep/CeePrepShell";
import { ceeprepApi, ceeprepUploadFields } from "@/lib/ceeprepApi";

function OfferForm({ onCreated }) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [bannerImage, setBannerImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      // Always multipart here (an image may be attached) -- is_active is
      // sent explicitly as a string for the same reason noted in
      // backend/api/admin_views.py (DRF's HTML-checkbox semantics for
      // multipart bodies would otherwise read a missing field as False).
      await ceeprepUploadFields("/admin/offers/", "POST", {
        title, subtitle, link_url: linkUrl, is_active: "true",
        ...(bannerImage ? { banner_image: bannerImage } : {}),
      });
      setTitle("");
      setSubtitle("");
      setLinkUrl("");
      setBannerImage(null);
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the offer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New offer</p>
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="hm-input" />
      <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Subtitle (optional)" className="hm-input" />
      <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="Link URL (e.g. https://ceeprep.com/plans)" className="hm-input" />
      <input type="file" accept="image/*" onChange={(e) => setBannerImage(e.target.files?.[0] || null)} className="text-xs" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">
        {submitting ? "Publishing..." : "Publish offer"}
      </button>
    </form>
  );
}

function OfferRow({ offer, onChanged }) {
  async function toggleActive() {
    await ceeprepApi.patch(`/admin/offers/${offer.id}/`, { is_active: !offer.is_active });
    onChanged();
  }

  async function remove() {
    if (!confirm(`Delete "${offer.title}"? This can't be undone.`)) return;
    await ceeprepApi.del(`/admin/offers/${offer.id}/`);
    onChanged();
  }

  return (
    <div className="hm-card flex items-start justify-between gap-3 p-4">
      <div className="flex items-start gap-3">
        {offer.banner_image && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={offer.banner_image} alt="" className="h-14 w-20 flex-none rounded-lg border border-[var(--color-border)] object-cover" />
        )}
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{offer.title}</p>
          {offer.subtitle && <p className="text-xs text-[var(--color-text-muted)]">{offer.subtitle}</p>}
          {offer.link_url && <p className="text-xs text-brand-blue">{offer.link_url}</p>}
        </div>
      </div>
      <div className="flex flex-none items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${offer.is_active ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
          {offer.is_active ? "Active" : "Hidden"}
        </span>
        <button onClick={toggleActive} className="hm-btn-outline text-xs">{offer.is_active ? "Hide" : "Show"}</button>
        <button onClick={remove} className="text-xs font-semibold text-brand-red">Delete</button>
      </div>
    </div>
  );
}

function OffersContent() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    ceeprepApi.get("/admin/offers/").then(setOffers).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }

  useEffect(load, []);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Offers</h1>
      <OfferForm onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : error ? (
        <p className="text-sm text-brand-red">{error}</p>
      ) : offers.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No offers yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {offers.map((o) => <OfferRow key={o.id} offer={o} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePrepOffersPage() {
  return (
    <RequireCeePrepStaff>
      <CeePrepShell>
        <OffersContent />
      </CeePrepShell>
    </RequireCeePrepStaff>
  );
}
