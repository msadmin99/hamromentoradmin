"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Physics PYQs (central-admin Phase 2 addition, owner-approved
// 2026-12-05, CP-05). Exam boards are the real, fixed set the owner
// approved for the student-facing app (IOM/MOE/KU/BPKIHS/AIIMS/AIEEE/
// BHU/NEET, seeded by a backend data migration) -- this page lets the
// owner add more later or retire one (is_active), never invents papers
// or years on its own.

function BoardForm({ onCreated }) {
  const [name, setName] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/pyq/boards/", { name, full_name: fullName });
      setName(""); setFullName("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create this exam board.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-wrap gap-2 p-4">
      <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Short name (e.g. IOM)" className="hm-input w-40" />
      <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name (optional)" className="hm-input flex-1" />
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Add exam board</button>
    </form>
  );
}

function BoardCard({ board, onChanged }) {
  async function toggleActive() {
    await ceephysicsApi.patch(`/admin/pyq/boards/${board.id}/`, { is_active: !board.is_active });
    onChanged();
  }

  return (
    <div className="hm-card flex items-center justify-between p-4">
      <div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[var(--color-text)]">{board.name}</p>
          {!board.is_active && (
            <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--color-text-muted)]">Hidden</span>
          )}
        </div>
        {board.full_name && <p className="text-xs text-[var(--color-text-muted)]">{board.full_name}</p>}
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">{board.question_count} question(s) total</p>
      </div>
      <div className="flex flex-none items-center gap-2">
        <button onClick={toggleActive} className="hm-btn-outline text-xs">{board.is_active ? "Hide" : "Unhide"}</button>
        <Link href={`/ceephysics/pyq/${board.id}`} className="hm-btn-primary text-xs">Manage years →</Link>
      </div>
    </div>
  );
}

function PyqContent() {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    ceephysicsApi.get("/admin/pyq/boards/").then(setBoards).finally(() => setLoading(false));
  }

  useEffect(load, []);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Physics PYQs — Exam Boards</h1>
        <Link href="/ceephysics/pyq/bulk-import" className="hm-btn-outline text-xs">Bulk upload PYQ papers</Link>
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">
        Add an exam year under a board, then upload its questions (individually or in bulk). A board with no
        published years shows as &quot;Soon&quot; in the app -- it never shows invented papers.
      </p>
      <BoardForm onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : (
        <div className="flex flex-col gap-3">
          {boards.map((b) => <BoardCard key={b.id} board={b} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsPyqPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <PyqContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
