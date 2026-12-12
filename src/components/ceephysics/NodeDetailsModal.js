"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Curriculum-provenance metadata editor (redesigned 2026-12-07): these
// fields (grade_classification/source_type/source_reference/
// curriculum_version) have no equivalent in DrGutka's own Subjects
// module -- CEE Physics-specific. Kept in an on-demand modal (opened
// via each card's "⚙ Details" button) rather than an always-visible
// inline form, so the main card view stays as visually clean as
// DrGutka's reference. Never shown for Subject -- that model has none
// of these fields and the backend serializer doesn't expose them.
const KIND_ENDPOINT = { unit: "content-units", chapter: "content-chapters", topic: "content-topics", subtopic: "content-subtopics" };
const GRADE_OPTIONS = [
  { value: "", label: "— (inherit/none)" },
  { value: "xi", label: "Grade XI" },
  { value: "xii", label: "Grade XII" },
];
const SOURCE_TYPE_OPTIONS = [
  { value: "official", label: "Official (CDC/NEB)" },
  { value: "faculty", label: "Faculty-authored" },
];

export default function NodeDetailsModal({ kind, node, onSaved, onClose }) {
  const [gradeClassification, setGradeClassification] = useState(node.grade_classification || "");
  const [sourceType, setSourceType] = useState(node.source_type || "faculty");
  const [sourceReference, setSourceReference] = useState(node.source_reference || "");
  const [curriculumVersion, setCurriculumVersion] = useState(node.curriculum_version || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${node.id}/`, {
        grade_classification: gradeClassification,
        source_type: sourceType,
        source_reference: sourceReference,
        curriculum_version: curriculumVersion,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`${node.name} — curriculum details`} onClose={onClose}>
      <form onSubmit={handleSave} className="flex flex-col gap-3">
        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Grade classification</span>
            <select value={gradeClassification} onChange={(e) => setGradeClassification(e.target.value)} className="hm-input">
              {GRADE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-1 flex-col gap-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">Curriculum source</span>
            <select value={sourceType} onChange={(e) => setSourceType(e.target.value)} className="hm-input">
              {SOURCE_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Curriculum version (e.g. NEB-2076-Physics)</span>
          <input value={curriculumVersion} onChange={(e) => setCurriculumVersion(e.target.value)} className="hm-input" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Source reference / citation</span>
          <textarea value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} rows={3} className="hm-input" />
        </label>
        <p className="text-[10px] text-[var(--color-text-muted)]">
          This metadata is independent of name, teaching order and visibility -- changing it never touches those.
        </p>
        {error && <p className="text-xs text-brand-red">{error}</p>}
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="hm-btn-outline text-xs">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="hm-btn-primary text-xs">
            {saving ? "Saving..." : "Save details"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
