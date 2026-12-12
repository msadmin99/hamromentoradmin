"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { ceephysicsApi } from "@/lib/ceephysicsApi";
import LecturePickerDialog from "./LecturePickerDialog";

const PROGRAMME_LABELS = { cee: "Complete Physics / Crash Course", grade_xii: "Grade-XII Physics" };

// Direct QBank-to-Lecture MCQ Assignment (2026-12-09): one question's
// own lecture associations -- inspect, remove, or attach to more --
// opened from its QBank row's "Lectures" indicator. Removal reuses the
// existing lecture-side endpoint (api/admin_content_views.py's
// LectureQuestionAdminDetailView) -- one shared association model,
// not a parallel one for this direction.
export default function QuestionLecturesDialog({ question, onClose }) {
  const [memberships, setMemberships] = useState(null);
  const [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  function load() {
    ceephysicsApi
      .get(`/admin/qbank/questions/${question.id}/lectures/`)
      .then(setMemberships)
      .catch((err) => setError(err.message || "Couldn't load this question's lecture associations."));
  }

  useEffect(load, [question.id]);

  async function remove(membership) {
    if (!confirm(`Remove this question from "${membership.lecture_title}"?`)) return;
    try {
      await ceephysicsApi.del(`/admin/lectures/${membership.lecture_id}/questions/${membership.id}/`);
      load();
    } catch (err) {
      setError(err.message || "Couldn't remove this association.");
    }
  }

  async function attach(lectureIds) {
    await ceephysicsApi.post(`/admin/qbank/questions/${question.id}/lectures/`, { lecture_ids: lectureIds });
    load();
  }

  return (
    <>
      <Modal title="Lecture associations" onClose={onClose}>
        <p className="mb-3 text-xs text-[var(--color-text-muted)]">{question.text}</p>
        {error && <p className="mb-2 text-xs text-brand-red">{error}</p>}
        {memberships === null ? (
          <p className="text-xs text-[var(--color-text-muted)]">Loading...</p>
        ) : memberships.length === 0 ? (
          <p className="text-xs italic text-[var(--color-text-muted)]">Not attached to any lecture yet.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {memberships.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface-muted)] px-2 py-1.5">
                <span className="text-xs text-[var(--color-text)]">
                  <span className="font-medium">{m.lecture_title}</span>{" "}
                  <span className="text-[var(--color-text-muted)]">
                    — {PROGRAMME_LABELS[m.programme] || m.programme} / {m.subject_name} / {m.chapter_name}
                  </span>
                </span>
                <span className="flex flex-none items-center gap-2">
                  <Link href={`/ceephysics/lectures/${m.lecture_id}`} className="text-xs font-semibold text-brand-blue">
                    Open Builder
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
            + Attach to another lecture
          </button>
          <button onClick={onClose} className="hm-btn-primary text-xs">
            Done
          </button>
        </div>
      </Modal>
      {pickerOpen && (
        <LecturePickerDialog
          title="Attach this question to lecture(s)"
          alreadyAttachedIds={(memberships || []).map((m) => m.lecture_id)}
          onConfirm={attach}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
