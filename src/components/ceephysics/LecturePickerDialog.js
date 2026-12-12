"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Direct QBank-to-Lecture MCQ Assignment (2026-12-09): one shared
// lecture-search-and-select dialog, reused by both the single-question
// "Attach to lecture" action and the bulk "Attach N selected questions"
// action -- same underlying catalog.LectureQuestion association either
// way, just a different question_ids list passed to onConfirm.
// Reuses the existing /admin/lectures/?search= endpoint (no new
// backend lecture-search API needed).
const PROGRAMME_LABELS = { cee: "Complete Physics / Crash Course", grade_xii: "Grade-XII Physics" };

export default function LecturePickerDialog({ title, alreadyAttachedIds = [], onConfirm, onClose }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function runSearch(e) {
    e?.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await ceephysicsApi.get(`/admin/lectures/?search=${encodeURIComponent(search)}`);
      setResults(data);
      setSearched(true);
    } catch (err) {
      setError(err.message || "Couldn't search lectures.");
    } finally {
      setLoading(false);
    }
  }

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function confirm() {
    if (selected.size === 0) return;
    setSubmitting(true);
    setError("");
    try {
      await onConfirm(Array.from(selected));
      onClose();
    } catch (err) {
      setError(err.message || "Couldn't attach to the selected lecture(s).");
      setSubmitting(false);
    }
  }

  return (
    <Modal title={title || "Attach to lecture(s)"} onClose={onClose} wide>
      <form onSubmit={runSearch} className="flex gap-2">
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search lectures by title..."
          className="hm-input flex-1 text-xs"
        />
        <button type="submit" disabled={loading} className="hm-btn-outline text-xs">
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      <div className="mt-3 flex max-h-72 flex-col gap-1 overflow-y-auto">
        {!searched && (
          <p className="text-xs italic text-[var(--color-text-muted)]">
            Search by lecture title to find lectures to attach -- across Complete Physics, Crash Course and
            Grade-XII.
          </p>
        )}
        {searched && results.length === 0 && (
          <p className="text-xs italic text-[var(--color-text-muted)]">No lecture matches &quot;{search}&quot;.</p>
        )}
        {results.map((l) => {
          const already = alreadyAttachedIds.includes(l.id);
          return (
            <label
              key={l.id}
              className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${
                already ? "opacity-50" : "cursor-pointer hover:bg-[var(--color-surface-muted)]"
              }`}
            >
              <input type="checkbox" disabled={already} checked={already || selected.has(l.id)} onChange={() => toggle(l.id)} />
              <span className="flex-1">
                <span className="font-medium text-[var(--color-text)]">{l.title}</span>{" "}
                <span className="text-[var(--color-text-muted)]">
                  — {PROGRAMME_LABELS[l.programme] || l.programme} / {l.subject_name} / {l.chapter_name}
                </span>
              </span>
              {already && <span className="text-[10px] font-bold uppercase text-brand-green">Already attached</span>}
            </label>
          );
        })}
      </div>

      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}
      <div className="mt-4 flex items-center justify-between">
        <p className="text-xs text-[var(--color-text-muted)]">{selected.size} selected</p>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="hm-btn-outline text-xs">
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={selected.size === 0 || submitting}
            className="hm-btn-primary text-xs"
          >
            {submitting ? "Attaching..." : `Attach to ${selected.size || ""} lecture${selected.size === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
