"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// QB-DUP Phase 2 (owner-approved 2026-12-28), item 5: "Delete must be a
// soft delete with Trash and Restore, and a confirmation showing whether
// the question is published and how many student attempts it has."
//
// It replaces the old bare `confirm("...This cannot be undone.")` in
// QuestionListItem.js, which was wrong on both counts: it claimed
// irreversibility that no longer applies, and it asked for a decision
// without showing any of the facts the decision depends on. The facts
// come from the server (admin/qbank/questions/<id>/deletion-impact/) --
// never recomputed here, so this dialog can't disagree with what the
// delete endpoint will actually do.
//
// Permanent deletion is deliberately a second, separate step behind a
// typed confirmation, and the server blocks it outright once any student
// has attempted the question (owner: "Permanent deletion of questions
// with attempts stays blocked").

function ImpactRow({ label, value, tone = "normal" }) {
  const toneClass =
    tone === "warn" ? "text-brand-amber" : tone === "bad" ? "text-brand-red" : "text-[var(--color-text)]";
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[var(--color-border)] py-1.5 last:border-b-0">
      <span className="text-xs text-[var(--color-text-muted)]">{label}</span>
      <span className={`text-xs font-semibold ${toneClass}`}>{value}</span>
    </div>
  );
}

export default function DeleteQuestionDialog({ question, onClose, onDeleted }) {
  const [impact, setImpact] = useState(null);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [permanentMode, setPermanentMode] = useState(false);
  const [typedConfirm, setTypedConfirm] = useState("");

  useEffect(() => {
    ceephysicsApi
      .get(`/admin/qbank/questions/${question.id}/deletion-impact/`)
      .then(setImpact)
      .catch((err) => setError(err.message || "Couldn't check what deleting this question would affect."));
  }, [question.id]);

  async function remove({ permanent }) {
    setBusy(true);
    setError("");
    try {
      const query = permanent
        ? "?permanent=1"
        : reason.trim()
          ? `?reason=${encodeURIComponent(reason.trim())}`
          : "";
      await ceephysicsApi.del(`/admin/qbank/questions/${question.id}/${query}`);
      onDeleted?.({ permanent });
      onClose();
    } catch (err) {
      setError(err.message || "That question couldn't be deleted.");
    } finally {
      setBusy(false);
    }
  }

  const blocked = impact?.blocked;
  const attempts = impact?.attempt_count ?? 0;

  return (
    <Modal title={permanentMode ? "Delete permanently" : "Move question to Trash"} onClose={onClose}>
      <p className="mb-3 line-clamp-3 text-xs text-[var(--color-text-muted)]">#{question.id} · {question.text}</p>

      {error && <p className="mb-2 text-xs text-brand-red">{error}</p>}

      {impact === null ? (
        <p className="text-xs text-[var(--color-text-muted)]">Checking what this would affect...</p>
      ) : (
        <>
          <div className="mb-3 rounded-lg bg-[var(--color-surface-muted)] px-3 py-1.5">
            <ImpactRow
              label="Status"
              value={impact.is_active ? "Published — students can see it now" : "Unpublished"}
              tone={impact.is_active ? "warn" : "normal"}
            />
            <ImpactRow
              label="Student attempts"
              value={attempts === 0 ? "None" : `${attempts}`}
              tone={attempts > 0 ? "warn" : "normal"}
            />
            <ImpactRow label="QAD sets" value={impact.qad_set_count === 0 ? "None" : `${impact.qad_set_count}`} tone={impact.qad_set_count > 0 ? "warn" : "normal"} />
            <ImpactRow label="Lectures" value={impact.lecture_count === 0 ? "None" : `${impact.lecture_count}`} />
          </div>

          {impact.warnings?.length > 0 && (
            <ul className="mb-3 flex flex-col gap-1">
              {impact.warnings.map((w) => (
                <li key={w} className="rounded bg-brand-amber/10 px-2 py-1 text-xs text-brand-amber">{w}</li>
              ))}
            </ul>
          )}

          {blocked ? (
            /* Owner's item 6: a live QAD set blocks the delete outright --
               the server refuses it too, so there is no button here to
               press. Unpublishing the set is the admin's way forward. */
            <p className="mb-3 rounded-lg bg-brand-red/10 px-3 py-2 text-xs font-semibold text-brand-red">
              This question is used by a QAD set that is currently live. Unpublish that set first, then delete the
              question.
            </p>
          ) : permanentMode ? (
            <>
              <p className="mb-2 rounded-lg bg-brand-red/10 px-3 py-2 text-xs text-brand-red">
                Permanent deletion removes the question and its options from the database. It cannot be restored from
                the Trash.
              </p>
              {!impact.can_delete_permanently && (
                <p className="mb-2 text-xs font-semibold text-brand-red">
                  Blocked: {attempts} student attempt{attempts === 1 ? "" : "s"} reference this question. Move it to
                  the Trash instead — the attempt history stays intact.
                </p>
              )}
              {impact.can_delete_permanently && (
                <label className="mb-3 block text-xs text-[var(--color-text-muted)]">
                  Type DELETE to confirm
                  <input
                    value={typedConfirm}
                    onChange={(e) => setTypedConfirm(e.target.value)}
                    className="hm-input mt-1 w-full text-xs"
                    placeholder="DELETE"
                  />
                </label>
              )}
            </>
          ) : (
            <>
              <p className="mb-2 text-xs text-[var(--color-text-muted)]">
                The question is unpublished and hidden from students, but kept in the Trash and can be restored. Past
                student results are not changed.
              </p>
              <label className="mb-3 block text-xs text-[var(--color-text-muted)]">
                Reason (optional, recorded in the audit log)
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="hm-input mt-1 w-full text-xs"
                  placeholder="e.g. Superseded by #1234"
                />
              </label>
            </>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={onClose} className="hm-btn-outline text-xs">Cancel</button>
            {!blocked && !permanentMode && (
              <>
                <button
                  type="button"
                  onClick={() => setPermanentMode(true)}
                  className="hm-btn-outline text-xs text-brand-red"
                >
                  Delete permanently...
                </button>
                <button type="button" disabled={busy} onClick={() => remove({ permanent: false })} className="hm-btn-primary text-xs">
                  {busy ? "Moving..." : "Move to Trash"}
                </button>
              </>
            )}
            {!blocked && permanentMode && (
              <>
                <button type="button" onClick={() => { setPermanentMode(false); setTypedConfirm(""); }} className="hm-btn-outline text-xs">
                  Back
                </button>
                <button
                  type="button"
                  disabled={busy || !impact.can_delete_permanently || typedConfirm !== "DELETE"}
                  onClick={() => remove({ permanent: true })}
                  className="hm-btn-primary bg-brand-red text-xs hover:bg-brand-red"
                >
                  {busy ? "Deleting..." : "Delete permanently"}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
