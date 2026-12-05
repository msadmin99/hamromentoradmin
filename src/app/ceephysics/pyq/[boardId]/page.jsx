"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function YearForm({ boardId, onCreated }) {
  const [year, setYear] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/pyq/years/", { exam_board: boardId, year: Number(year) });
      setYear("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create this exam year (it may already exist for this board).");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-wrap items-start gap-2 p-4">
      <input required type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="Year (e.g. 2016)" className="hm-input w-40" />
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary text-xs">Add exam year</button>
    </form>
  );
}

function YearRow({ year, onChanged }) {
  const [error, setError] = useState("");

  async function togglePublish() {
    await ceephysicsApi.patch(`/admin/pyq/years/${year.id}/`, { is_published: !year.is_published });
    onChanged();
  }

  async function remove() {
    if (!confirm(`Delete ${year.year}? This only works if it has no questions.`)) return;
    try {
      await ceephysicsApi.del(`/admin/pyq/years/${year.id}/`);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't delete -- it likely still has questions.");
    }
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{year.year}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{year.question_count} question(s)</p>
        </div>
        <div className="flex flex-none items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${year.is_published ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
            {year.is_published ? "Published" : "Draft"}
          </span>
          <button onClick={togglePublish} className="hm-btn-outline text-xs">{year.is_published ? "Unpublish" : "Publish"}</button>
          <Link href={`/ceephysics/pyq/years/${year.id}`} className="hm-btn-primary text-xs">Questions →</Link>
          <button onClick={remove} className="text-xs font-semibold text-brand-red">Delete</button>
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}
    </div>
  );
}

function BoardYearsContent() {
  const { boardId } = useParams();
  const [board, setBoard] = useState(null);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([
      ceephysicsApi.get("/admin/pyq/boards/"),
      ceephysicsApi.get(`/admin/pyq/years/?exam_board=${boardId}`),
    ]).then(([boards, yearList]) => {
      setBoard(boards.find((b) => String(b.id) === String(boardId)) || null);
      setYears(yearList);
    }).finally(() => setLoading(false));
  }

  useEffect(load, [boardId]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div>
        <Link href="/ceephysics/pyq" className="text-xs font-semibold text-brand-blue">← All exam boards</Link>
        <h1 className="mt-1 text-lg font-bold text-[var(--color-text)]">{board ? board.name : "Exam board"} — Years</h1>
      </div>
      <YearForm boardId={boardId} onCreated={load} />
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : years.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No exam years yet -- add one above.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {years.map((y) => <YearRow key={y.id} year={y} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsPyqBoardPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <BoardYearsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
