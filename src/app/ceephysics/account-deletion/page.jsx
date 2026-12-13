"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// WEB-CP16C: central-admin surface for the account-deletion requests
// students already submit via the public, unauthenticated
// POST /api/public/account-deletion-request/ (Google Play requires a
// web-accessible deletion request path independent of being logged in --
// see compliance/models.py). This page is a UI on top of the one real
// deletion mechanism (compliance.services, reused by Django admin's own
// equivalent action) -- it does not delete anything itself; every
// mutation still goes through that same shared, audited service.

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "incomplete", label: "Incomplete" },
  { key: "completed", label: "Completed" },
  { key: "rejected", label: "Rejected" },
  { key: "", label: "All" },
];

const STATUS_BADGE = {
  completed: "bg-brand-red-light text-brand-red",
  rejected: "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]",
  pending: "bg-amber-100 text-amber-700",
  // WEB-CP17C: 'incomplete' means a Cloudflare R2 deletion failed and
  // the account's own data was deliberately NOT deleted yet (access is
  // disabled, but it needs a Retry) -- a distinct, attention-grabbing
  // color so it never reads as a quiet/neutral state. 'processing' is
  // the brief in-flight state the same request passes through while
  // this synchronous action runs; it should essentially never be seen
  // at rest, but is styled the same as 'incomplete' in case a request
  // is ever caught stuck there (e.g. the server crashed mid-request).
  incomplete: "bg-orange-100 text-orange-700",
  processing: "bg-orange-100 text-orange-700",
};

function CascadePreview({ preview }) {
  if (!preview) return <p className="text-xs text-[var(--color-text-muted)]">Loading account preview...</p>;
  if (!preview.found) {
    return (
      <p className="text-xs text-[var(--color-text-muted)]">
        No account matches this identifier. Approving will mark this request <strong>rejected</strong> with that note --
        there is nothing to delete.
      </p>
    );
  }
  if (preview.blocked) {
    return <p className="text-xs text-brand-red">{preview.reason}</p>;
  }
  const entries = Object.entries(preview.cascade_summary || {});
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold text-[var(--color-text)]">
        This will permanently delete the account and every row below. This cannot be undone.
      </p>
      <ul className="list-disc pl-4 text-xs text-[var(--color-text-muted)]">
        {entries.length === 0 ? <li>Just the account itself -- no related data found.</li> : entries.map(([model, count]) => (
          <li key={model}>{model}: {count} row{count === 1 ? "" : "s"}</li>
        ))}
      </ul>
    </div>
  );
}

function RequestRow({ request, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState(null);
  const [confirmText, setConfirmText] = useState("");
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function toggle() {
    setExpanded((v) => !v);
    if (!expanded && !detail) {
      ceephysicsApi
        .get(`/admin/account-deletion-requests/${request.id}/`)
        .then(setDetail)
        .catch((err) => setError(err.message || "Couldn't load request detail."));
    }
  }

  async function approve() {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/account-deletion-requests/${request.id}/action/`, {
        action: "approve", confirm: confirmText,
      });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't process this deletion.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!rejectNote.trim()) {
      setError("A note is required to reject a request (e.g. \"could not verify identity\").");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/account-deletion-requests/${request.id}/action/`, {
        action: "reject", note: rejectNote.trim(),
      });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't reject this request.");
    } finally {
      setBusy(false);
    }
  }

  async function retry() {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/account-deletion-requests/${request.id}/action/`, { action: "retry" });
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't retry this deletion.");
    } finally {
      setBusy(false);
    }
  }

  const confirmMatches = confirmText.trim() === request.username_or_email;

  return (
    <div className="hm-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{request.username_or_email}</p>
          {request.reason && <p className="text-xs text-[var(--color-text-muted)]">Reason: {request.reason}</p>}
          <p className="text-xs text-[var(--color-text-muted)]">Requested {new Date(request.requested_at).toLocaleString()}</p>
          {request.decided_at && (
            <p className="text-xs text-[var(--color-text-muted)]">Decided {new Date(request.decided_at).toLocaleString()}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${STATUS_BADGE[request.status] || ""}`}>
            {request.status}
          </span>
          <button onClick={toggle} className="hm-btn-outline text-xs">{expanded ? "Hide" : "View"}</button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 flex flex-col gap-3 rounded-lg bg-[var(--color-surface-muted)] p-3">
          {request.admin_note && (
            <p className="text-xs text-[var(--color-text-muted)]"><strong>Admin note:</strong> {request.admin_note}</p>
          )}

          {request.status === "pending" && (
            <>
              <CascadePreview preview={detail?.preview} />

              {error && <p className="text-xs text-brand-red">{error}</p>}

              <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
                <p className="text-xs font-semibold text-[var(--color-text)]">
                  To permanently delete, type the identifier exactly: <code>{request.username_or_email}</code>
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={request.username_or_email}
                    className="hm-input flex-1"
                  />
                  <button
                    onClick={approve}
                    disabled={busy || !confirmMatches}
                    className="hm-btn-primary text-xs disabled:opacity-40"
                  >
                    Delete account and all data
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
                <p className="text-xs font-semibold text-[var(--color-text)]">Or reject this request</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="Reason (e.g. could not verify identity, duplicate request)"
                    className="hm-input flex-1"
                  />
                  <button onClick={reject} disabled={busy} className="hm-btn-outline text-xs">Reject</button>
                </div>
              </div>
            </>
          )}

          {(request.status === "incomplete" || request.status === "processing") && (
            <>
              <p className="text-xs text-[var(--color-text)]">
                Account access has already been disabled. The account&apos;s own data was deliberately{" "}
                <strong>not</strong> deleted yet because storage cleanup failed -- nothing else can touch this
                account until you retry.
              </p>
              {request.pending_storage_keys?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[var(--color-text)]">Files still pending deletion from Cloudflare R2:</p>
                  <ul className="list-disc pl-4 text-xs text-[var(--color-text-muted)]">
                    {request.pending_storage_keys.map((key) => <li key={key}>{key}</li>)}
                  </ul>
                </div>
              )}
              <CascadePreview preview={detail?.preview} />
              {error && <p className="text-xs text-brand-red">{error}</p>}
              <button onClick={retry} disabled={busy} className="hm-btn-primary text-xs disabled:opacity-40 self-start">
                Retry storage cleanup
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AccountDeletionContent() {
  const [tab, setTab] = useState("pending");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (tab) params.set("status", tab);
    if (search) params.set("search", search);
    const qs = params.toString();
    ceephysicsApi
      .get(`/admin/account-deletion-requests/${qs ? `?${qs}` : ""}`)
      .then(setRequests)
      .catch((err) => setError(err.message || "Couldn't load deletion requests."))
      .finally(() => setLoading(false));
  }

  useEffect(load, [tab, search]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-bold text-[var(--color-text)]">Account Deletion Requests</h1>
        <p className="text-xs text-[var(--color-text-muted)]">
          Students request deletion through the app or website without needing to be logged in. Review each request,
          confirm the identity, and process it here -- every deletion is permanent, audited, and refuses staff/admin
          accounts automatically.
        </p>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); }}
        className="flex gap-2"
      >
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by username or email"
          className="hm-input w-full max-w-xs"
        />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>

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
      ) : requests.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">Nothing here.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {requests.map((r) => <RequestRow key={r.id} request={r} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsAccountDeletionPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <AccountDeletionContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
