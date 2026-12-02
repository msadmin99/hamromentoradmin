"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import { api } from "@/lib/api";

const ENDPOINTS = {
  revoke: (deviceId) => `/admin/devices/${deviceId}/revoke/`,
};

export default function SecurityActionDialog({ targetId, operation, deviceId, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const buildPath = ENDPOINTS[operation];

  async function confirm() {
    if (!reason.trim()) {
      setError("A reason is required.");
      return;
    }
    if (!buildPath) {
      setError(`Unsupported action: ${operation}`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post(buildPath(deviceId), { reason: reason.trim() });
      onDone?.();
    } catch (err) {
      setError(err.message || "The action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Revoke device access" onClose={onClose}>
      <p className="mb-3 text-sm text-[var(--color-text-muted)]">
        This immediately revokes the device&apos;s access for student #{targetId}. Provide a reason for the audit log.
      </p>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={3}
        className="hm-input mb-3 w-full"
        placeholder="Reason for revoking this device..."
      />
      {error && <p className="mb-3 text-xs text-brand-red">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="hm-btn-outline text-xs" disabled={busy}>
          Cancel
        </button>
        <button type="button" onClick={confirm} className="hm-btn-primary text-xs" disabled={busy}>
          {busy ? "Revoking..." : "Revoke device"}
        </button>
      </div>
    </Modal>
  );
}
