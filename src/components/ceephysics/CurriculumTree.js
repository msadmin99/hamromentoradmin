"use client";

import { useEffect, useMemo, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const GRADE_LABEL = { xi: "Grade XI", xii: "Grade XII", '': "" };

function badge(node) {
  if (node.is_placeholder) return { text: "Unclassified", className: "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]" };
  if (node.is_cee_extension) return { text: "CEE Extension", className: "bg-brand-blue/10 text-brand-blue" };
  if (node.grade_classification) return { text: GRADE_LABEL[node.grade_classification] || node.grade_classification, className: "bg-brand-green-light text-brand-green" };
  return null;
}

function matches(node, query) {
  return node.name.toLowerCase().includes(query);
}

// Each level names its children array differently in the API response
// (Subject.units, Unit.chapters, Chapter.topics once lazy-loaded,
// Topic.subtopics) -- this is the one place that mapping lives, so Row
// itself can stay generic.
const CHILD_KIND = { subject: "unit", unit: "chapter", chapter: "topic", topic: "subtopic" };
function childrenOf(node, kind) {
  if (kind === "subject") return node.units || [];
  if (kind === "unit") return node.chapters || [];
  if (kind === "chapter") return node.topics || [];
  if (kind === "topic") return node.subtopics || [];
  return [];
}

// Topic/Subtopic are lazy-loaded per chapter (CP-06 backend design: the
// tree endpoint deliberately omits them to avoid fetching hundreds of
// leaf nodes for a subject the admin hasn't expanded yet) -- this
// component fetches them on first expand and caches the result on the
// chapter node itself so re-collapsing/re-expanding doesn't refetch.

const KIND_ENDPOINT = { subject: "content-subjects", unit: "content-units", chapter: "content-chapters", topic: "content-topics", subtopic: "content-subtopics" };

function Row({ node, kind, depth, selected, onSelect, expandedIds, onToggleExpand, query, gradeFilter, loadChapterChildren, siblingIndex, siblingCount, onReorder }) {
  const isExpanded = expandedIds.has(`${kind}-${node.id}`);
  const hasChildren = kind === "chapter" ? true : childrenOf(node, kind).length > 0;
  const isSelected = selected && selected.kind === kind && selected.id === node.id;
  const b = badge(node);

  const countParts = [];
  if (node.lecture_count) countParts.push(`${node.lecture_count} lec`);
  if (node.qbank_question_count) countParts.push(`${node.qbank_question_count} q`);
  if (node.qad_set_count) countParts.push(`${node.qad_set_count} qad`);

  async function toggle() {
    const key = `${kind}-${node.id}`;
    if (!isExpanded && kind === "chapter" && !node._childrenLoaded) {
      await loadChapterChildren(node);
    }
    onToggleExpand(key);
  }

  const gradeHidden = gradeFilter !== "all" && node.grade_classification && node.grade_classification !== gradeFilter;
  if (gradeHidden) return null;

  return (
    <div>
      <button
        type="button"
        onClick={() => onSelect(kind, node)}
        className={`flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs transition ${
          isSelected ? "bg-brand-blue/10 text-brand-blue" : "text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
        }`}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
      >
        {hasChildren ? (
          <span onClick={(e) => { e.stopPropagation(); toggle(); }} className="w-4 flex-none text-center text-[var(--color-text-muted)]">
            {isExpanded ? "▾" : "▸"}
          </span>
        ) : <span className="w-4 flex-none" />}
        <span className={`truncate ${matches(node, query) && query ? "font-semibold" : ""}`}>{node.name}</span>
        {!node.is_active && <span className="flex-none text-[9px] font-bold uppercase text-brand-red">Hidden</span>}
        {b && <span className={`flex-none rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase ${b.className}`}>{b.text}</span>}
        {countParts.length > 0 && <span className="flex-none text-[10px] text-[var(--color-text-muted)]">{countParts.join(" · ")}</span>}
        {kind === "chapter" && node.has_no_resources && <span className="flex-none text-[9px] font-semibold text-amber-600">Empty</span>}
        {onReorder && siblingCount > 1 && (
          <span className="ml-auto flex flex-none items-center gap-0.5">
            <span
              role="button" aria-label="Move up" tabIndex={0}
              onClick={(e) => { e.stopPropagation(); if (siblingIndex > 0) onReorder(kind, node, -1); }}
              className={`px-1 ${siblingIndex === 0 ? "pointer-events-none opacity-25" : "text-[var(--color-text-muted)] hover:text-brand-blue"}`}
            >▲</span>
            <span
              role="button" aria-label="Move down" tabIndex={0}
              onClick={(e) => { e.stopPropagation(); if (siblingIndex < siblingCount - 1) onReorder(kind, node, 1); }}
              className={`px-1 ${siblingIndex === siblingCount - 1 ? "pointer-events-none opacity-25" : "text-[var(--color-text-muted)] hover:text-brand-blue"}`}
            >▼</span>
          </span>
        )}
      </button>
      {isExpanded && childrenOf(node, kind).map((child, index, arr) => (
        <Row
          key={`${CHILD_KIND[kind]}-${child.id}`}
          node={child} kind={CHILD_KIND[kind]} depth={depth + 1}
          selected={selected} onSelect={onSelect} expandedIds={expandedIds} onToggleExpand={onToggleExpand}
          query={query} gradeFilter={gradeFilter} loadChapterChildren={loadChapterChildren}
          siblingIndex={index} siblingCount={arr.length} onReorder={onReorder}
        />
      ))}
    </div>
  );
}

export default function CurriculumTree({ courseId, selected, onSelect, refreshKey }) {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [expandedIds, setExpandedIds] = useState(new Set());

  function load() {
    if (!courseId) return;
    setLoading(true);
    setError("");
    ceephysicsApi.get(`/admin/curriculum/tree/?course=${courseId}`)
      .then((data) => setSubjects(data))
      .catch((err) => setError(err.message || "Couldn't load the curriculum tree."))
      .finally(() => setLoading(false));
  }

  useEffect(load, [courseId, refreshKey]);

  async function loadChapterChildren(chapterNode) {
    try {
      const topics = await ceephysicsApi.get(`/admin/curriculum/tree/chapter/${chapterNode.id}/children/`);
      chapterNode._childrenLoaded = true;
      chapterNode.topics = topics;
      setSubjects((prev) => [...prev]); // force a re-render with the mutated node
    } catch {
      // Leave collapsed -- the toggle button can simply be pressed again to retry.
    }
  }

  function onToggleExpand(key) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function expandAll() {
    const ids = new Set();
    for (const subject of subjects) {
      ids.add(`subject-${subject.id}`);
      for (const unit of subject.units) {
        ids.add(`unit-${unit.id}`);
        for (const chapter of unit.chapters) ids.add(`chapter-${chapter.id}`);
      }
    }
    setExpandedIds(ids);
  }

  function collapseAll() {
    setExpandedIds(new Set());
  }

  async function handleReorder(kind, node, direction) {
    const parentList = findSiblingList(subjects, kind, node.id);
    if (!parentList) return;
    const index = parentList.findIndex((n) => n.id === node.id);
    const other = parentList[index + direction];
    if (!other) return;
    try {
      await Promise.all([
        ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${node.id}/`, { order: other.order }),
        ceephysicsApi.patch(`/admin/${KIND_ENDPOINT[kind]}/${other.id}/`, { order: node.order }),
      ]);
      load();
    } catch {
      // Leave as-is -- the arrows can simply be pressed again.
    }
  }

  function findSiblingList(nodes, kind, nodeId) {
    // Walks the already-loaded tree to find the exact array `nodeId`
    // lives in, regardless of depth -- siblings always share one parent's
    // child array, so order only ever needs comparing within that array.
    for (const subject of nodes) {
      if (kind === "unit" && subject.units.some((u) => u.id === nodeId)) return subject.units;
      for (const unit of subject.units) {
        if (kind === "chapter" && unit.chapters.some((c) => c.id === nodeId)) return unit.chapters;
        for (const chapter of unit.chapters) {
          const topics = chapter.topics || [];
          if (kind === "topic" && topics.some((t) => t.id === nodeId)) return topics;
          for (const topic of topics) {
            const subtopics = topic.subtopics || [];
            if (kind === "subtopic" && subtopics.some((s) => s.id === nodeId)) return subtopics;
          }
        }
      }
    }
    return null;
  }

  // CP-07 (2026-12-05): the client-side filter below only ever sees
  // whatever's already loaded (Topic/Subtopic only once their chapter's
  // been expanded) -- this backend search covers the *entire* hierarchy
  // for the course regardless of what's loaded, debounced so typing
  // doesn't fire a request per keystroke.
  const [serverResults, setServerResults] = useState(null);
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) { setServerResults(null); return; }
    const handle = setTimeout(() => {
      ceephysicsApi.get(`/admin/curriculum/search/?course=${courseId}&q=${encodeURIComponent(trimmed)}`)
        .then(setServerResults)
        .catch(() => setServerResults([]));
    }, 300);
    return () => clearTimeout(handle);
  }, [query, courseId]);

  async function jumpToResult(result) {
    const toExpand = new Set(expandedIds);
    for (const subject of subjects) toExpand.add(`subject-${subject.id}`); // only ever a handful of subjects
    if (result.unit_id) toExpand.add(`unit-${result.unit_id}`);
    if (result.chapter_id) toExpand.add(`chapter-${result.chapter_id}`);
    if (result.topic_id) toExpand.add(`topic-${result.topic_id}`);

    if ((result.kind === 'topic' || result.kind === 'subtopic') && result.chapter_id) {
      const chapterNode = findNodeById(subjects, 'chapter', result.chapter_id);
      if (chapterNode && !chapterNode._childrenLoaded) {
        await loadChapterChildren(chapterNode);
      }
    }
    setExpandedIds(toExpand);
    setQuery("");
    setServerResults(null);

    const node = findNodeById(subjects, result.kind, result.id);
    if (node) onSelect(result.kind, node);
  }

  function findNodeById(nodes, kind, nodeId) {
    for (const subject of nodes) {
      if (kind === 'subject' && subject.id === nodeId) return subject;
      for (const unit of subject.units) {
        if (kind === 'unit' && unit.id === nodeId) return unit;
        for (const chapter of unit.chapters) {
          if (kind === 'chapter' && chapter.id === nodeId) return chapter;
          for (const topic of chapter.topics || []) {
            if (kind === 'topic' && topic.id === nodeId) return topic;
            for (const subtopic of topic.subtopics || []) {
              if (kind === 'subtopic' && subtopic.id === nodeId) return subtopic;
            }
          }
        }
      }
    }
    return null;
  }

  const normalizedQuery = query.trim().toLowerCase();
  // Client-side filter over whatever is currently loaded (Subject/Unit/
  // Chapter always; Topic/Subtopic only once their chapter's been
  // expanded) -- a deliberate tradeoff for the lazy-loading design above,
  // not a bug: searching for a not-yet-expanded topic's name won't find
  // it until that chapter is opened at least once.
  const visibleSubjects = useMemo(() => {
    if (!normalizedQuery) return subjects;
    function unitMatches(unit) {
      return matches(unit, normalizedQuery) || unit.chapters.some((c) => chapterMatches(c));
    }
    function chapterMatches(chapter) {
      if (matches(chapter, normalizedQuery)) return true;
      return (chapter.topics || []).some((t) => matches(t, normalizedQuery) || (t.subtopics || []).some((s) => matches(s, normalizedQuery)));
    }
    return subjects
      .map((s) => ({ ...s, units: s.units.filter(unitMatches) }))
      .filter((s) => matches(s, normalizedQuery) || s.units.length > 0);
  }, [subjects, normalizedQuery]);

  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="relative">
        <input
          value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search curriculum..." className="hm-input text-xs"
        />
        {serverResults !== null && (
          <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-[var(--color-border)] bg-white shadow-lg">
            {serverResults.length === 0 ? (
              <p className="p-2 text-xs text-[var(--color-text-muted)]">No matches anywhere in this course.</p>
            ) : serverResults.map((r) => (
              <button
                key={`${r.kind}-${r.id}`} type="button" onClick={() => jumpToResult(r)}
                className="block w-full border-b border-[var(--color-border)] px-2 py-1.5 text-left text-xs last:border-b-0 hover:bg-[var(--color-surface-muted)]"
              >
                <span className="font-semibold text-[var(--color-text)]">{r.name}</span>
                <span className="ml-1 text-[9px] font-bold uppercase text-[var(--color-text-muted)]">{r.kind}</span>
                <p className="truncate text-[10px] text-[var(--color-text-muted)]">{r.path.join(' → ')}</p>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="hm-input w-auto text-xs">
          <option value="all">All grades</option>
          <option value="xi">Grade XI</option>
          <option value="xii">Grade XII</option>
        </select>
        <button onClick={expandAll} className="hm-btn-outline text-[10px]">Expand all</button>
        <button onClick={collapseAll} className="hm-btn-outline text-[10px]">Collapse all</button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <p className="p-2 text-xs text-[var(--color-text-muted)]">Loading...</p>
        ) : error ? (
          <div className="p-2">
            <p className="text-xs text-brand-red">{error}</p>
            <button onClick={load} className="hm-btn-outline mt-2 text-xs">Retry</button>
          </div>
        ) : visibleSubjects.length === 0 ? (
          <p className="p-2 text-xs text-[var(--color-text-muted)]">No matches.</p>
        ) : (
          visibleSubjects.map((subject, index) => (
            <Row
              key={`subject-${subject.id}`} node={subject} kind="subject" depth={0}
              selected={selected} onSelect={onSelect} expandedIds={expandedIds} onToggleExpand={onToggleExpand}
              query={normalizedQuery} gradeFilter={gradeFilter} loadChapterChildren={loadChapterChildren}
              siblingIndex={index} siblingCount={visibleSubjects.length} onReorder={handleReorder}
            />
          ))
        )}
      </div>
    </div>
  );
}
