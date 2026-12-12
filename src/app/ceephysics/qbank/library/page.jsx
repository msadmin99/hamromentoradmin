"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import QuestionBulkAssociationBar from "@/components/ceephysics/QuestionBulkAssociationBar";
import QuestionListItem from "@/components/ceephysics/QuestionListItem";
import QbankNav from "@/components/ceephysics/QbankNav";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Dedicated paginated Question Library (QB-02, 2026-12-09): the
// backend pagination/filter API (api/admin_qbank_views.py's
// QuestionAdminListView) was already built in CP-85 -- this is its
// first real consumer. Filter/page state lives entirely in the URL
// query string, so returning here (e.g. after opening a question in
// the Unified Editor and pressing Back) restores exactly where the
// admin left off -- no separate persistence mechanism needed.

const REVIEW_STATUS_OPTIONS = [
  { value: "", label: "Any review status" },
  { value: "draft", label: "Draft" },
  { value: "ai_verified", label: "AI-verified" },
  { value: "faculty_approved", label: "Faculty-approved" },
];
const PUBLICATION_OPTIONS = [
  { value: "", label: "Any publication status" },
  { value: "true", label: "Published" },
  { value: "false", label: "Draft (unpublished)" },
];
const DIFFICULTY_OPTIONS = [
  { value: "", label: "Any difficulty" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];
const TRISTATE_OPTIONS = (label) => [
  { value: "", label: `Any (${label})` },
  { value: "true", label: `Has ${label}` },
  { value: "false", label: `No ${label}` },
];

function buildQuery(filters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== "" && v != null) params.set(k, v);
  });
  return params;
}

function QuestionLibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters = useMemo(() => ({
    search: searchParams.get("search") || "",
    chapter: searchParams.get("chapter") || "",
    review_status: searchParams.get("review_status") || "",
    is_active: searchParams.get("is_active") || "",
    difficulty: searchParams.get("difficulty") || "",
    has_lecture: searchParams.get("has_lecture") || "",
    has_qad: searchParams.get("has_qad") || "",
    has_explanation: searchParams.get("has_explanation") || "",
    has_diagram: searchParams.get("has_diagram") || "",
    has_graph: searchParams.get("has_graph") || "",
    has_interactive: searchParams.get("has_interactive") || "",
    import_batch: searchParams.get("import_batch") || "",
    unified_chapter: searchParams.get("unified_chapter") || "",
    sort: searchParams.get("sort") || "newest",
  }), [searchParams]);
  const page = Number(searchParams.get("page") || "1");
  const pageSize = Number(searchParams.get("page_size") || "25");

  const [chapters, setChapters] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    ceephysicsApi.get("/admin/qbank/chapters/").then(setChapters).catch(() => undefined);
  }, []);

  function load() {
    const qs = buildQuery({ ...filters, page, page_size: pageSize });
    ceephysicsApi.get(`/admin/qbank/questions/?${qs.toString()}`).then(setData).catch((err) => setError(err.message || "Couldn't load questions."));
  }

  useEffect(load, [searchParams]);

  function updateFilters(patch, resetPage = true) {
    const next = buildQuery({ ...filters, ...patch, page: resetPage ? 1 : page, page_size: pageSize });
    router.push(`/ceephysics/qbank/library?${next.toString()}`);
  }

  function goToPage(nextPage) {
    const next = buildQuery({ ...filters, page: nextPage, page_size: pageSize });
    router.push(`/ceephysics/qbank/library?${next.toString()}`);
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  const results = data?.results || [];
  const count = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const allOnPageSelected = results.length > 0 && results.every((q) => selectedIds.has(q.id));

  const advancedKeys = ["is_active", "difficulty", "has_explanation", "has_diagram", "has_graph", "has_interactive", "has_lecture", "has_qad"];
  const advancedActiveCount = advancedKeys.filter((k) => filters[k]).length;

  function chipLabel(key, value) {
    if (key === "chapter") {
      const c = chapters.find((ch) => String(ch.id) === String(value));
      return c ? `${c.subject_name} / ${c.name}` : `Chapter #${value}`;
    }
    if (key === "review_status") return REVIEW_STATUS_OPTIONS.find((o) => o.value === value)?.label || value;
    if (key === "is_active") return PUBLICATION_OPTIONS.find((o) => o.value === value)?.label || value;
    if (key === "difficulty") return DIFFICULTY_OPTIONS.find((o) => o.value === value)?.label || value;
    if (key === "import_batch") return `Batch #${value}`;
    if (key === "unified_chapter" && value === "none") return "Unmapped (no curriculum link)";
    const tristateLabels = {
      has_explanation: "explanation", has_diagram: "diagram", has_graph: "graph",
      has_interactive: "interactive component", has_lecture: "lecture association", has_qad: "QAD association",
    };
    if (key in tristateLabels) return `${value === "true" ? "Has" : "No"} ${tristateLabels[key]}`;
    return `${key}: ${value}`;
  }

  const activeChips = Object.entries(filters).filter(([k, v]) => v && k !== "search" && k !== "sort");

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <QbankNav />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Question Library</h1>
        <Link href="/ceephysics/qbank/questions/new" className="hm-btn-primary text-xs">+ Create question</Link>
      </div>

      {/* Compact toolbar (Additional Screenshot-Based Corrections,
          2026-12-09): only search + the two most-used filters are
          always visible -- the rest live behind "Advanced filters" so
          questions are visible without scrolling past ~10 dropdowns
          first, the owner's own explicit complaint about the previous
          layout. */}
      <form
        onSubmit={(e) => { e.preventDefault(); updateFilters({ search: searchDraft }); }}
        className="hm-card flex flex-col gap-2 p-3"
      >
        <div className="flex flex-wrap gap-2">
          <input
            value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search by question ID or statement..." className="hm-input flex-1 text-xs"
          />
          <button type="submit" className="hm-btn-outline text-xs">Search</button>
          <select value={filters.chapter} onChange={(e) => updateFilters({ chapter: e.target.value })} className="hm-input w-auto text-xs">
            <option value="">Any chapter</option>
            {chapters.map((c) => <option key={c.id} value={c.id}>{c.subject_name} / {c.name}</option>)}
          </select>
          <select value={filters.review_status} onChange={(e) => updateFilters({ review_status: e.target.value })} className="hm-input w-auto text-xs">
            {REVIEW_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={filters.sort} onChange={(e) => updateFilters({ sort: e.target.value }, false)} className="hm-input w-auto text-xs">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="id_desc">ID (high to low)</option>
            <option value="id_asc">ID (low to high)</option>
          </select>
          <button type="button" onClick={() => setAdvancedOpen((v) => !v)} className="hm-btn-outline text-xs">
            Advanced filters{advancedActiveCount > 0 ? ` (${advancedActiveCount})` : ""} {advancedOpen ? "▲" : "▼"}
          </button>
        </div>

        {advancedOpen && (
          <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-2">
            <select value={filters.is_active} onChange={(e) => updateFilters({ is_active: e.target.value })} className="hm-input w-auto text-xs">
              {PUBLICATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select value={filters.difficulty} onChange={(e) => updateFilters({ difficulty: e.target.value })} className="hm-input w-auto text-xs">
              {DIFFICULTY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {[
              ["has_explanation", "explanation"], ["has_diagram", "diagram"], ["has_graph", "graph"],
              ["has_interactive", "interactive component"], ["has_lecture", "lecture association"], ["has_qad", "QAD association"],
            ].map(([key, label]) => (
              <select key={key} value={filters[key]} onChange={(e) => updateFilters({ [key]: e.target.value })} className="hm-input w-auto text-xs">
                {TRISTATE_OPTIONS(label).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ))}
          </div>
        )}

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--color-border)] pt-2">
            {activeChips.map(([key, value]) => (
              <span key={key} className="flex items-center gap-1 rounded-full bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase text-brand-blue">
                {chipLabel(key, value)}
                <button type="button" onClick={() => updateFilters({ [key]: "" })} className="ml-0.5" aria-label={`Remove ${key} filter`}>✕</button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => router.push("/ceephysics/qbank/library")}
              className="text-[10px] font-semibold text-[var(--color-text-muted)] underline"
            >
              Clear all
            </button>
          </div>
        )}
      </form>

      {error && <p className="text-xs text-brand-red">{error}</p>}

      <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)]">
        <span>{count} question(s) match these filters</span>
        <label className="flex items-center gap-1.5">
          Page size
          <select
            value={pageSize}
            onChange={(e) => router.push(`/ceephysics/qbank/library?${buildQuery({ ...filters, page: 1, page_size: e.target.value }).toString()}`)}
            className="hm-input w-auto text-xs"
          >
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      {results.length > 0 && (
        <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
          <input
            type="checkbox" checked={allOnPageSelected}
            onChange={() => setSelectedIds(allOnPageSelected ? new Set() : new Set(results.map((q) => q.id)))}
          />
          Select all {results.length} on this page
        </label>
      )}
      {selectedIds.size > 0 && (
        <QuestionBulkAssociationBar selectedIds={selectedIds} onClearSelection={clearSelection} onDone={load} />
      )}

      <div className="flex flex-col gap-2">
        {!data ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
        ) : results.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No questions match these filters.</p>
        ) : (
          results.map((q) => (
            <QuestionListItem key={q.id} question={q} selected={selectedIds.has(q.id)} onToggleSelect={toggleSelect} onChanged={load} />
          ))
        )}
      </div>

      {data && totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-xs">
          <button disabled={page <= 1} onClick={() => goToPage(page - 1)} className="hm-btn-outline text-xs disabled:opacity-40">Previous</button>
          <span className="text-[var(--color-text-muted)]">Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => goToPage(page + 1)} className="hm-btn-outline text-xs disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}

export default function QuestionLibraryPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <Suspense fallback={null}>
          <QuestionLibraryContent />
        </Suspense>
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
