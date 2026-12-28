"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import QbankNav from "@/components/ceephysics/QbankNav";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// QB-DUP Phase 2 (owner-approved 2026-12-28), item 5: "Delete must be a
// soft delete with Trash and Restore".
//
// This page is the other half of DeleteQuestionDialog. It deliberately
// does NOT reuse QuestionListItem: every action on that row (publish,
// attach to a lecture, open the editor, delete) is wrong for a trashed
// question, and a row that offered them would invite exactly the
// mistakes the Trash exists to make recoverable. A trashed question has
// two meaningful actions, Restore and Delete permanently, and nothing
// else.
//
// Restore can be refused by the server when an identical question has
// appeared in the meantime (owner's item 7, "Re-check on Restore"). The
// conflict is shown here with a link to the clashing question, so the
// admin can look before deciding to restore anyway.

function TrashedQuestionRow({ question, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflicts, setConflicts] = useState(null);

  async function restore({ force = false } = {}) {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/qbank/questions/${question.id}/restore/`, force ? { force: true } : {});
      onChanged();
    } catch (err) {
      if (err.status === 409 && err.data?.code === "restore_conflict") {
        setConflicts(err.data.conflicts || []);
      } else {
        setError(err.message || "That question couldn't be restored.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function removeForever() {
    if (!confirm("Delete this question permanently? It will not be recoverable.")) return;
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.del(`/admin/qbank/questions/${question.id}/?permanent=1`);
      onChanged();
    } catch (err) {
      setError(err.message || "That question couldn't be deleted permanently.");
    } finally {
      setBusy(false);
    }
  }

  const deletedAt = question.deleted_at ? new Date(question.deleted_at).toLocaleString() : "";

  return (
    <div className="hm-card border-l-4 border-l-[var(--color-text-muted)] p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-[var(--color-text-muted)]">
            #{question.id}
            {question.subject_name && ` · ${question.subject_name} / ${question.chapter_name}`}
            {!question.subject_name && question.exam_board_name && ` · ${question.exam_board_name} ${question.exam_year_value ?? ""}`}
          </p>
          <MixedMathText html={question.text} className="text-sm text-[var(--color-text)]" />
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            Trashed {deletedAt}
            {question.deleted_by_username && ` by ${question.deleted_by_username}`}
            {question.delete_reason && ` — ${question.delete_reason}`}
          </p>
          {question.was_active_before_delete && (
            <p className="mt-1 text-xs text-brand-amber">Was published before it was trashed — restoring republishes it.</p>
          )}
          {error && <p className="mt-1 text-xs text-brand-red">{error}</p>}
          {conflicts && (
            <div className="mt-2 rounded-lg bg-brand-amber/10 px-2 py-1.5">
              <p className="text-xs font-semibold text-brand-amber">
                An identical question already exists in this destination:
              </p>
              <ul className="mt-1 flex flex-col gap-0.5">
                {conflicts.map((c) => (
                  <li key={c.question_id} className="text-xs">
                    <Link href={`/ceephysics/qbank/questions/${c.question_id}`} className="font-semibold text-brand-blue">
                      #{c.question_id}
                    </Link>{" "}
                    <span className="text-[var(--color-text-muted)]">{c.is_active ? "(published)" : "(unpublished)"}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-1.5 flex gap-2">
                <button type="button" onClick={() => setConflicts(null)} className="hm-btn-outline text-xs">Keep in Trash</button>
                <button type="button" disabled={busy} onClick={() => restore({ force: true })} className="hm-btn-primary text-xs">
                  Restore anyway
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-none items-center gap-1.5">
          <button type="button" disabled={busy} onClick={() => restore()} className="hm-btn-primary text-xs">
            {busy ? "Working..." : "Restore"}
          </button>
          <button type="button" disabled={busy} onClick={removeForever} className="hm-btn-outline text-xs text-brand-red">
            Delete permanently
          </button>
        </div>
      </div>
    </div>
  );
}

function TrashContent() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  function load() {
    ceephysicsApi
      .get(`/admin/qbank/trash/${query ? `?search=${encodeURIComponent(query)}` : ""}`)
      .then((payload) => { setData(payload); setError(""); })
      .catch((err) => setError(err.message || "Couldn't load the Trash."));
  }

  useEffect(load, [query]);

  const results = data?.results || [];

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <QbankNav />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Trash</h1>
        <Link href="/ceephysics/qbank/library" className="hm-btn-outline text-xs">Back to Question Library</Link>
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">
        Deleted questions are kept here. They are unpublished and invisible to students, but their options and past
        student attempts are untouched, so restoring one brings back exactly the question that was answered.
      </p>

      <form
        onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}
        className="flex gap-2"
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search trashed question text"
          className="hm-input flex-1 text-xs"
        />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>

      {error && <p className="text-sm text-brand-red">{error}</p>}

      <div className="flex flex-col gap-2">
        {!data && !error ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
        ) : results.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            {query ? "No trashed questions match that search." : "The Trash is empty."}
          </p>
        ) : (
          <>
            <p className="text-xs text-[var(--color-text-muted)]">
              {data.count} trashed question{data.count === 1 ? "" : "s"}
              {data.count > results.length && ` (showing the ${results.length} most recent)`}
            </p>
            {results.map((q) => (
              <TrashedQuestionRow key={q.id} question={q} onChanged={load} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

export default function QbankTrashPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <TrashContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
