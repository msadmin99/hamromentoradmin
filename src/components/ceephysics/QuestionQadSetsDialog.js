"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import QadSetPickerDialog from "./QadSetPickerDialog";

// Direct QBank-to-QAD assignment (2026-12-09): the QAD-set mirror of
// QuestionLecturesDialog.js. Removal reuses the existing QAD-set-side
// endpoint (api/admin_qad_views.py's QadSetQuestionRemoveView) -- one
// shared association model, not a parallel one for this direction.
export default function QuestionQadSetsDialog({ question, onClose }) {
  const [memberships, setMemberships] = useState(null);
  const [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  function load() {
    ceephysicsApi
      .get(`/admin/qbank/questions/${question.id}/qad-sets/`)
      .then(setMemberships)
      .catch((err) => setError(err.message || "Couldn't load this question's QAD set associations."));
  }

  useEffect(load, [question.id]);

  async function remove(membership) {
    if (!confirm(`Remove this question from "${membership.qad_set_title}"?`)) return;
    try {
      await ceephysicsApi.del(`/admin/qad/sets/${membership.qad_set_id}/questions/${membership.id}/`);
      load();
    } catch (err) {
      setError(err.message || "Couldn't remove this association.");
    }
  }

  async function attach(qadSetIds) {
    await ceephysicsApi.post(`/admin/qbank/questions/${question.id}/qad-sets/`, { qad_set_ids: qadSetIds });
    load();
  }

  return (
    <>
      <Modal title="QAD set associations" onClose={onClose}>
        <p className="mb-3 text-xs text-[var(--color-text-muted)]">{question.text}</p>
        {error && <p className="mb-2 text-xs text-brand-red">{error}</p>}
        {memberships === null ? (
          <p className="text-xs text-[var(--color-text-muted)]">Loading...</p>
        ) : memberships.length === 0 ? (
          <p className="text-xs italic text-[var(--color-text-muted)]">Not attached to any QAD set yet.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {memberships.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface-muted)] px-2 py-1.5">
                <span className="text-xs text-[var(--color-text)]">
                  <span className="font-medium">{m.qad_set_title}</span>{" "}
                  <span className="text-[var(--color-text-muted)]">— {m.subject_name} / {m.chapter_name}</span>
                </span>
                <span className="flex flex-none items-center gap-2">
                  <Link href={`/ceephysics/qad?search=${encodeURIComponent(m.qad_set_title)}`} className="text-xs font-semibold text-brand-blue">
                    Open QAD set
                  </Link>
                  <button onClick={() => remove(m)} className="text-xs font-semibold text-brand-red">
                    Remove
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex justify-between">
          <button onClick={() => setPickerOpen(true)} className="hm-btn-outline text-xs">
            + Attach to another QAD set
          </button>
          <button onClick={onClose} className="hm-btn-primary text-xs">
            Done
          </button>
        </div>
      </Modal>
      {pickerOpen && (
        <QadSetPickerDialog
          title="Attach this question to QAD set(s)"
          alreadyAttachedIds={(memberships || []).map((m) => m.qad_set_id)}
          onConfirm={attach}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
