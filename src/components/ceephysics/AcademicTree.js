"use client";

import { useEffect, useRef, useState } from "react";
import EditableName from "@/components/EditableName";
import FilteredResourceList from "@/components/ceephysics/FilteredResourceList";
import NodeDetailsModal from "@/components/ceephysics/NodeDetailsModal";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Shared Subject->Unit->Chapter navigation shell (AAM-02/03, 2026-12-08),
// extracted from CurriculumManager.js so Lecture Management/QAD/Grade-XII
// redesigns reuse the exact same tree/search/reorder/metadata/resource-
// drawer machinery instead of re-implementing it. What hangs off an
// expanded Chapter is caller-supplied via `renderChapterBody` -- this file
// owns everything Subject/Unit/Chapter-generic; it knows nothing about
// Topics/Subtopics/Lectures/QAD sets.

export const KIND_ENDPOINT = {
  subject: "content-subjects", unit: "content-units", chapter: "content-chapters",
  topic: "content-topics", subtopic: "content-subtopics",
};
export const KIND_LABEL = { subject: "Subject", unit: "Unit", chapter: "Chapter", topic: "Topic", subtopic: "Subtopic" };
export const CHILD_KIND = { subject: "unit", unit: "chapter", chapter: "topic", topic: "subtopic" };
export const PARENT_FIELD = { unit: "subject", chapter: "unit", topic: "chapter", subtopic: "topic" };
const GRADE_LABEL = { xi: "Grade XI", xii: "Grade XII" };

export function badge(node) {
  if (node.is_placeholder) {
    return { text: "Unclassified", className: "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]" };
  }
  if (node.is_cee_extension) return { text: "CEE Extension", className: "bg-brand-blue/10 text-brand-blue" };
  if (node.grade_classification) {
    return { text: GRADE_LABEL[node.grade_classification] || node.grade_classification, className: "bg-brand-green-light text-brand-green" };
  }
  return null;
}

function countBadgeParts(node) {
  const parts = [];
  if (node.lecture_count) parts.push(`${node.lecture_count} lec`);
  if (node.qbank_question_count) parts.push(`${node.qbank_question_count} q`);
  if (node.qad_set_count) parts.push(`${node.qad_set_count} qad`);
  return parts;
}

async function reorderSiblings(kind, node, siblings, direction, onDone) {
  const index = siblings.findIndex((n) => n.id === node.id);
  const other = siblings[index + direction];
  if (!other) return;
  try {
    await Promise.all([
      ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${node.id}/`, { order: other.order }),
      ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${other.id}/`, { order: node.order }),
    ]);
    await onDone();
  } catch {
    // Leave as-is -- the arrows can simply be pressed again.
  }
}

export function ReorderButtons({ kind, node, siblings, onReordered }) {
  if (!siblings || siblings.length <= 1) return null;
  const index = siblings.findIndex((n) => n.id === node.id);
  return (
    <span className="flex flex-none items-center gap-0.5">
      <button
        type="button"
        disabled={index <= 0}
        onClick={() => reorderSiblings(kind, node, siblings, -1, onReordered)}
        className={`px-1 text-xs ${index <= 0 ? "pointer-events-none opacity-25" : "text-[var(--color-text-muted)] hover:text-brand-blue"}`}
        aria-label="Move up"
      >
        ▲
      </button>
      <button
        type="button"
        disabled={index === siblings.length - 1}
        onClick={() => reorderSiblings(kind, node, siblings, 1, onReordered)}
        className={`px-1 text-xs ${index === siblings.length - 1 ? "pointer-events-none opacity-25" : "text-[var(--color-text-muted)] hover:text-brand-blue"}`}
        aria-label="Move down"
      >
        ▼
      </button>
    </span>
  );
}

function VisibilityToggle({ kind, node, onToggled }) {
  const [saving, setSaving] = useState(false);

  async function toggle() {
    setSaving(true);
    try {
      await ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${node.id}/`, { is_active: !node.is_active });
      await onToggled();
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saving}
      className={`flex-none rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
        node.is_active ? "text-[var(--color-text-muted)] hover:text-brand-red" : "bg-brand-red/10 text-brand-red"
      }`}
      title={node.is_active ? "Visible to students -- click to hide" : "Hidden -- click to show"}
    >
      {node.is_active ? "Visible" : "Hidden"}
    </button>
  );
}

function DeleteButton({ kind, node, onDeleted }) {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirm(`Delete this ${KIND_LABEL[kind].toLowerCase()}? This only works if it has no children or resources attached.`)) return;
    setDeleting(true);
    setError("");
    try {
      await ceephysicsApi.del(`/admin/${KIND_ENDPOINT[kind]}/${node.id}/`);
      await onDeleted();
    } catch (err) {
      setError(err.data?.detail || err.message || "Couldn't delete this.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <span className="flex flex-col items-end gap-0.5">
      <button type="button" onClick={handleDelete} disabled={deleting} className="flex-none text-xs text-brand-red" aria-label={`Delete ${kind}`}>
        🗑
      </button>
      {error && <span className="max-w-[10rem] text-right text-[9px] text-brand-red">{error}</span>}
    </span>
  );
}

export function AddChildForm({ parentKind, parentId, siblingCount, onCreated }) {
  const childKind = CHILD_KIND[parentKind];
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!childKind) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/${KIND_ENDPOINT[childKind]}/`, {
        [PARENT_FIELD[childKind]]: parentId,
        name: name.trim(),
        order: siblingCount,
      });
      setName("");
      await onCreated();
    } catch (err) {
      setError(err.message || `Couldn't create this ${KIND_LABEL[childKind].toLowerCase()}.`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] px-3 py-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={`New ${KIND_LABEL[childKind].toLowerCase()} name`}
        className="hm-input flex-1 py-1 text-xs"
      />
      <button type="submit" disabled={submitting} className="hm-btn-outline flex-none text-xs">
        + Add {KIND_LABEL[childKind].toLowerCase()}
      </button>
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
    </form>
  );
}

export function NodeHeader({ kind, node, siblings, onRefresh, readOnly }) {
  const [showDetails, setShowDetails] = useState(false);
  const [showResources, setShowResources] = useState(false);
  const countParts = countBadgeParts(node);
  const b = badge(node);
  const hasMetadata = kind !== "subject" && !readOnly;
  const hasDelete = kind !== "subject" && !readOnly;

  async function handleRename(name) {
    await ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${node.id}/`, { name });
    await onRefresh();
  }

  return (
    <div className="flex w-full flex-col gap-1">
      <div className="flex w-full flex-wrap items-center gap-2">
        {readOnly ? (
          <span className="text-sm font-semibold text-[var(--color-text)]">{node.name}</span>
        ) : (
          <EditableName value={node.name} onSave={handleRename} textClassName="text-sm font-semibold text-[var(--color-text)]" />
        )}
        {b && <span className={`flex-none rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${b.className}`}>{b.text}</span>}
        {!readOnly && <VisibilityToggle kind={kind} node={node} onToggled={onRefresh} />}
        {countParts.length > 0 && (
          <button
            type="button"
            onClick={() => setShowResources((v) => !v)}
            className="flex-none text-[10px] font-semibold text-brand-blue hover:underline"
          >
            {countParts.join(" · ")}
          </button>
        )}
        {kind === "chapter" && node.has_no_resources && <span className="flex-none text-[9px] font-semibold text-amber-600">Empty</span>}
        <span className="ml-auto flex flex-none items-center gap-2">
          {!readOnly && <ReorderButtons kind={kind} node={node} siblings={siblings} onReordered={onRefresh} />}
          {hasMetadata && (
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="flex-none text-xs text-[var(--color-text-muted)] hover:text-brand-blue"
              aria-label="Curriculum details"
            >
              ⚙
            </button>
          )}
          {hasDelete && <DeleteButton kind={kind} node={node} onDeleted={onRefresh} />}
        </span>
      </div>
      {showResources && <FilteredResourceList kind={kind} node={node} />}
      {showDetails && <NodeDetailsModal kind={kind} node={node} onSaved={onRefresh} onClose={() => setShowDetails(false)} />}
    </div>
  );
}

export function useJumpHighlight(jumpTarget, kind, id) {
  const ref = useRef(null);
  const [flash, setFlash] = useState(false);
  const isTarget = !!jumpTarget && jumpTarget.kind === kind && jumpTarget.id === id;

  useEffect(() => {
    if (!isTarget) return undefined;
    ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget]);

  return { ref, flash, isTarget };
}

function ChapterBlock({ chapter, siblings, onRefresh, jumpTarget, gradeFilter, renderChapterBody, readOnly }) {
  const [expanded, setExpanded] = useState(false);
  const { ref, flash, isTarget } = useJumpHighlight(jumpTarget, "chapter", chapter.id);
  const shouldForceExpand = !!jumpTarget && (isTarget || jumpTarget.chapterId === chapter.id);

  useEffect(() => {
    if (shouldForceExpand) setExpanded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget]);

  if (gradeFilter !== "all" && chapter.grade_classification && chapter.grade_classification !== gradeFilter) return null;

  return (
    <div ref={ref} className={`overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] transition-shadow ${flash ? "ring-2 ring-brand-blue" : ""}`}>
      <div className="flex items-center gap-2 bg-white px-3 py-2">
        <button type="button" onClick={() => setExpanded((v) => !v)} className="w-4 flex-none text-center text-xs text-[var(--color-text-muted)]">
          {expanded ? "▾" : "▸"}
        </button>
        <NodeHeader kind="chapter" node={chapter} siblings={siblings} onRefresh={onRefresh} readOnly={readOnly} />
      </div>
      {expanded && (
        <div className="flex flex-col gap-2 p-3 pl-6">
          {renderChapterBody(chapter, { gradeFilter, jumpTarget, refreshTree: onRefresh })}
        </div>
      )}
    </div>
  );
}

function UnitBlock({ unit, siblings, onRefresh, jumpTarget, gradeFilter, renderChapterBody, readOnly }) {
  const [expanded, setExpanded] = useState(false);
  const chapters = unit.chapters || [];
  const { ref, flash, isTarget } = useJumpHighlight(jumpTarget, "unit", unit.id);
  const shouldForceExpand = !!jumpTarget && (isTarget || jumpTarget.unitId === unit.id);

  useEffect(() => {
    if (shouldForceExpand) setExpanded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget]);

  if (gradeFilter !== "all" && unit.grade_classification && unit.grade_classification !== gradeFilter) return null;

  return (
    <div ref={ref} className={`overflow-hidden rounded-lg border border-[var(--color-border)] bg-white transition-shadow ${flash ? "ring-2 ring-brand-blue" : ""}`}>
      <div className="flex items-center gap-2 bg-[var(--color-surface-muted)] px-3 py-2">
        <button type="button" onClick={() => setExpanded((v) => !v)} className="w-4 flex-none text-center text-xs text-[var(--color-text-muted)]">
          {expanded ? "▾" : "▸"}
        </button>
        <NodeHeader kind="unit" node={unit} siblings={siblings} onRefresh={onRefresh} readOnly={readOnly} />
      </div>
      {expanded && (
        <div className="flex flex-col gap-2 p-3 pl-6">
          {chapters.length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">No chapters yet.</p>}
          {chapters.map((chapter) => (
            <ChapterBlock
              key={chapter.id} chapter={chapter} siblings={chapters} onRefresh={onRefresh}
              jumpTarget={jumpTarget} gradeFilter={gradeFilter} renderChapterBody={renderChapterBody} readOnly={readOnly}
            />
          ))}
          {!readOnly && <AddChildForm parentKind="unit" parentId={unit.id} siblingCount={chapters.length} onCreated={onRefresh} />}
        </div>
      )}
    </div>
  );
}

function SubjectBlock({ subject, siblings, onRefresh, jumpTarget, gradeFilter, renderChapterBody, readOnly }) {
  const [expanded, setExpanded] = useState(true);
  const units = subject.units || [];

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-white">
      <div className="flex items-center gap-2 bg-[var(--color-surface-muted)] px-4 py-2.5">
        <button type="button" onClick={() => setExpanded((v) => !v)} className="w-4 flex-none text-center text-xs text-[var(--color-text-muted)]">
          {expanded ? "▾" : "▸"}
        </button>
        <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-brand-blue/10 text-[10px] font-bold text-brand-blue">S</span>
        <NodeHeader kind="subject" node={subject} siblings={siblings} onRefresh={onRefresh} readOnly={readOnly} />
      </div>
      {expanded && (
        <div className="flex flex-col gap-3 p-4">
          {units.length === 0 && <p className="text-xs italic text-[var(--color-text-muted)]">No units yet.</p>}
          {units.map((unit) => (
            <UnitBlock
              key={unit.id} unit={unit} siblings={units} onRefresh={onRefresh}
              jumpTarget={jumpTarget} gradeFilter={gradeFilter} renderChapterBody={renderChapterBody} readOnly={readOnly}
            />
          ))}
          {!readOnly && <AddChildForm parentKind="subject" parentId={subject.id} siblingCount={units.length} onCreated={onRefresh} />}
        </div>
      )}
    </div>
  );
}

export default function AcademicTree({ courseId, renderChapterBody, initialJumpTarget, readOnly }) {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [serverResults, setServerResults] = useState(null);
  const [jumpTarget, setJumpTarget] = useState(initialJumpTarget || null);

  async function load() {
    if (!courseId) return;
    setLoading(true);
    setError("");
    try {
      const data = await ceephysicsApi.get(`/admin/curriculum/tree/?course=${courseId}`);
      setSubjects(data);
    } catch (err) {
      setError(err.message || "Couldn't load the curriculum tree.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setServerResults(null);
      return undefined;
    }
    const handle = setTimeout(() => {
      ceephysicsApi
        .get(`/admin/curriculum/search/?course=${courseId}&q=${encodeURIComponent(trimmed)}`)
        .then(setServerResults)
        .catch(() => setServerResults([]));
    }, 300);
    return () => clearTimeout(handle);
  }, [query, courseId]);

  function jumpToResult(result) {
    setJumpTarget({ kind: result.kind, id: result.id, unitId: result.unit_id, chapterId: result.chapter_id, topicId: result.topic_id });
    setQuery("");
    setServerResults(null);
  }

  return (
    // WEB-CP19I: this tree sits inside an ancestor page panel that is
    // already the real `min-h-0 flex-1 overflow-y-auto` scroll region
    // (course/library/curriculum pages) -- but this root was `h-full`
    // with no `min-h-0` of its own, and the subjects list below had
    // `overflow-y-auto` with no height/flex-basis to actually constrain
    // against. A flex item's automatic min-height defaults to its
    // content size unless something gives it an explicit basis, so the
    // whole tree just grew to fit every expanded chapter instead of
    // scrolling -- the search bar stays fixed up top, only the subjects
    // list below it becomes the actual scrollable region now.
    <div className="flex h-full min-h-0 flex-col gap-3 p-4">
      <div className="relative flex flex-wrap items-center gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search curriculum..." className="hm-input max-w-xs text-xs" />
        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="hm-input w-auto text-xs">
          <option value="all">All grades</option>
          <option value="xi">Grade XI</option>
          <option value="xii">Grade XII</option>
        </select>
        {serverResults !== null && (
          <div className="absolute left-0 top-full z-10 mt-1 max-h-72 w-full max-w-xs overflow-y-auto rounded-lg border border-[var(--color-border)] bg-white shadow-lg">
            {serverResults.length === 0 ? (
              <p className="p-2 text-xs text-[var(--color-text-muted)]">No matches anywhere in this course.</p>
            ) : (
              serverResults.map((r) => (
                <button
                  key={`${r.kind}-${r.id}`}
                  type="button"
                  onClick={() => jumpToResult(r)}
                  className="block w-full border-b border-[var(--color-border)] px-2 py-1.5 text-left text-xs last:border-b-0 hover:bg-[var(--color-surface-muted)]"
                >
                  <span className="font-semibold text-[var(--color-text)]">{r.name}</span>
                  <span className="ml-1 text-[9px] font-bold uppercase text-[var(--color-text-muted)]">{r.kind}</span>
                  <p className="truncate text-[10px] text-[var(--color-text-muted)]">{r.path.join(" → ")}</p>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {loading && <p className="text-xs text-[var(--color-text-muted)]">Loading…</p>}
      {!loading && error && (
        <div>
          <p className="text-xs text-brand-red">{error}</p>
          <button onClick={load} className="hm-btn-outline mt-2 text-xs">
            Retry
          </button>
        </div>
      )}
      {!loading && !error && subjects.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">No subjects yet.</p>}

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {subjects.map((subject) => (
          <SubjectBlock
            key={subject.id}
            subject={subject}
            siblings={subjects}
            onRefresh={load}
            jumpTarget={jumpTarget}
            gradeFilter={gradeFilter}
            renderChapterBody={renderChapterBody}
            readOnly={readOnly}
          />
        ))}
      </div>
    </div>
  );
}
