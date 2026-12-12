"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";

// Academic Media Library (AAM-10, 2026-12-08): a standalone browse/
// upload/delete surface for the existing qbank.MediaAsset registry
// (images/SVGs, now also PDFs) -- the admin GET/POST/DELETE endpoints
// already existed (built for the Explanation Builder's inline picker)
// but no frontend page consumed the browse endpoint until now. Same
// private, independently-credentialed R2 academic-assets bucket as
// before -- no new infrastructure.

const KIND_FILTERS = [
  { value: "", label: "All" },
  { value: "image", label: "Images" },
  { value: "svg", label: "SVG diagrams" },
  { value: "pdf", label: "PDF documents" },
];

function AssetCard({ asset, onDeleted }) {
  const [error, setError] = useState("");

  async function remove() {
    if (!confirm(`Delete "${asset.original_filename || asset.kind}"? This can't be undone.`)) return;
    setError("");
    try {
      await ceephysicsApi.del(`/admin/qbank/media/${asset.id}/`);
      await onDeleted();
    } catch (err) {
      setError(err.data?.detail || err.message || "Couldn't delete this asset.");
    }
  }

  return (
    <div className="hm-card flex flex-col gap-2 p-3">
      <div className="flex h-24 items-center justify-center overflow-hidden rounded-lg bg-[var(--color-surface-muted)]">
        {asset.kind === "pdf" ? (
          <span className="text-3xl">📄</span>
        ) : asset.kind === "svg" ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={asset.url} alt="" className="max-h-24 max-w-full object-contain" />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={asset.url} alt="" className="h-24 w-full object-cover" />
        )}
      </div>
      <p className="truncate text-xs font-medium text-[var(--color-text)]" title={asset.original_filename}>
        {asset.original_filename || `(${asset.kind})`}
      </p>
      <div className="flex items-center justify-between text-[10px] text-[var(--color-text-muted)]">
        <span className="uppercase">{asset.file_format}</span>
        <span className={asset.is_used ? "text-brand-green" : ""}>{asset.is_used ? "In use" : "Unused"}</span>
      </div>
      <div className="flex items-center justify-between">
        <a href={asset.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-blue">Open</a>
        <button onClick={remove} disabled={asset.is_used} className={`text-xs font-semibold ${asset.is_used ? "cursor-not-allowed text-[var(--color-text-muted)]" : "text-brand-red"}`}>
          Delete
        </button>
      </div>
      {error && <p className="text-[10px] text-brand-red">{error}</p>}
    </div>
  );
}

function UploadForm({ onUploaded }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(file) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await ceephysicsUploadFields("/admin/qbank/media/", "POST", { file });
      await onUploaded();
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card flex flex-col gap-2 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">Upload a new asset</p>
      <p className="text-xs text-[var(--color-text-muted)]">JPG, PNG, WebP, SVG (max 5MB) or PDF (max 20MB).</p>
      <input type="file" accept="image/*,application/pdf,.svg" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} className="text-xs" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}

function MediaLibraryContent() {
  const [assets, setAssets] = useState(null);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");

  function load() {
    const params = new URLSearchParams();
    if (kind) params.set("kind", kind);
    if (search.trim()) params.set("search", search.trim());
    return ceephysicsApi.get(`/admin/qbank/media/?${params.toString()}`).then(setAssets);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Academic Media Library</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Reusable diagrams, graphs, images and PDF documents, shared across questions and lectures.
        </p>
      </div>

      <UploadForm onUploaded={load} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          {KIND_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setKind(f.value)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${kind === f.value ? "bg-brand-blue text-white" : "border border-[var(--color-border)] text-[var(--color-text-muted)]"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex flex-1 gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by filename..." className="hm-input max-w-xs text-xs" />
          <button type="submit" className="hm-btn-outline text-xs">Search</button>
        </form>
      </div>

      {assets === null ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
      ) : assets.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No assets match.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {assets.map((a) => <AssetCard key={a.id} asset={a} onDeleted={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsMediaLibraryPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <MediaLibraryContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
