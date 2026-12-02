"use client";

import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const TABS = [
  { key: "approved", label: "Approved" },
  { key: "pending", label: "Pending" },
  { key: "revoked", label: "Revoked" },
  { key: "", label: "All" },
];

function DeviceRow({ device, onChanged }) {
  const [busy, setBusy] = useState(false);

  async function approve() {
    setBusy(true);
    try {
      await ceephysicsApi.post(`/admin/devices/${device.id}/approve/`);
      onChanged();
    } catch (err) {
      alert(err.message || "Couldn't approve the device.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    const reason = prompt("Reason for revoking this device?");
    if (!reason || !reason.trim()) {
      if (reason !== null) alert("A reason is required.");
      return;
    }
    setBusy(true);
    try {
      await ceephysicsApi.post(`/admin/devices/${device.id}/revoke/`, { reason: reason.trim() });
      onChanged();
    } catch (err) {
      alert(err.message || "Couldn't revoke the device.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hm-card flex items-center justify-between p-4">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">{device.username} — {device.platform}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{device.label || "Unlabeled"} · registered {new Date(device.registered_at).toLocaleDateString()}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
          device.status === "approved" ? "bg-brand-green-light text-brand-green"
            : device.status === "revoked" ? "bg-brand-red-light text-brand-red"
              : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
        }`}>
          {device.status}
        </span>
        {device.status === "pending" && (
          <button onClick={approve} disabled={busy} className="text-xs font-semibold text-brand-blue">Approve</button>
        )}
        {device.status !== "revoked" && (
          <button onClick={revoke} disabled={busy} className="text-xs font-semibold text-brand-red">Revoke</button>
        )}
      </div>
    </div>
  );
}

function DevicesContent() {
  const [tab, setTab] = useState("approved");
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    ceephysicsApi
      .get(`/admin/devices/${tab ? `?status=${tab}` : ""}`)
      .then(setDevices)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(load, [tab]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">Devices</h1>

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
      ) : devices.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No devices here.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {devices.map((d) => <DeviceRow key={d.id} device={d} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsDevicesPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <DevicesContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
