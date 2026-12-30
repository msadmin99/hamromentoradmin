"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import OriginBadge from "@/components/ceephysics/OriginBadge";
import SearchableSelect from "@/components/ceephysics/SearchableSelect";
import { academicKind } from "@/components/ceephysics/academicKinds";
import { BulkPublishBar, bulkSetStatus, useBulkSelection } from "@/components/ceephysics/bulkPublish";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

/**
 * G12-7TAB (2026-12-29): list, filter, quick-create, publish/unpublish,
 * reorder and delete for the three new Grade-XII content types.
 *
 * One component for all three, configured by academicKinds.js. Follows
 * the existing NumericalsTable conventions: a chapter filter first
 * (content is always chapter-scoped), a stub quick-create that collects
 * only the required fields, and publishing as an explicit action
 * separate from creation.
 */

function StatusBadge({ status }) {
  const published = status === "published";
  return (
    <span
      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
        published ? "bg-emerald-50 text-emerald-700" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
      }`}
    >
      {published ? "PUBLISHED" : "DRAFT"}
    </span>
  );
}

export default function AcademicContentManager({ slug }) {
  const kind = useMemo(() => academicKind(slug), [slug]);

  const [chapters, setChapters] = useState([]);
  const [chapterId, setChapterId] = useState("");
  const [topics, setTopics] = useState([]);
  const [topicFilter, setTopicFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNote, setBulkNote] = useState("");

  const selection = useBulkSelection(items);

  useEffect(() => {
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ])
      .then(([units, subjects, allChapters]) => {
        const xiiUnitIds = new Set(units.filter((u) => u.grade_classification === "xii").map((u) => u.id));
        const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]));
        const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
        setChapters(
          allChapters
            .filter((c) => xiiUnitIds.has(c.unit))
            .map((c) => {
              const unit = unitById[c.unit];
              const subject = unit ? subjectById[unit.subject] : null;
              return { id: c.id, label: [subject?.name, unit?.name, c.name].filter(Boolean).join(" › ") };
            }),
        );
      })
      .catch(() => setChapters([]));
  }, []);

  useEffect(() => {
    const request = chapterId ? ceephysicsApi.get(`/admin/content-topics/?chapter=${chapterId}`) : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [chapterId]);

  // Every setState here is deferred into a promise callback rather than
  // run synchronously, because this is called straight from an effect
  // and the project's react-hooks/set-state-in-effect rule (rightly)
  // rejects synchronous setState in an effect body.
  const load = useCallback(
    () =>
      Promise.resolve().then(() => {
        if (!chapterId) {
          setItems([]);
          return undefined;
        }
        setLoading(true);
        const params = new URLSearchParams({ chapter: String(chapterId) });
        if (topicFilter) params.set("topic", topicFilter);
        if (statusFilter) params.set("status", statusFilter);
        if (search) params.set("search", search);
        return ceephysicsApi
          .get(`/admin/grade12/${kind.slug}/?${params.toString()}`)
          .then((data) => {
            setItems(data);
            setError("");
          })
          .catch((err) => setError(err.message || "Couldn't load this list."))
          .finally(() => setLoading(false));
      }),
    [chapterId, topicFilter, statusFilter, search, kind.slug],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!chapterId) return;
    setCreating(true);
    setError("");
    try {
      const payload = { chapter: Number(chapterId), ...draft };
      if (topicFilter) payload.topic = Number(topicFilter);
      await ceephysicsApi.post(`/admin/grade12/${kind.slug}/`, payload);
      setDraft({});
      load();
    } catch (err) {
      setError(err.message || "Couldn't create that record.");
    } finally {
      setCreating(false);
    }
  }

  async function runBulk(action) {
    if (!chapterId || selection.ids.length === 0) return;
    const verb = action === "publish" ? "Publish" : "Unpublish";
    if (!window.confirm(`${verb} ${selection.ids.length} ${kind.title.toLowerCase()} in this chapter?`)) return;
    setBulkBusy(true);
    setError("");
    setBulkNote("");
    try {
      const result = await bulkSetStatus({
        slug: kind.slug,
        chapterId,
        ids: selection.ids,
        action,
      });
      setBulkNote(
        `${verb}ed ${result.changed} of ${result.requested} selected ` +
          `${kind.title.toLowerCase()}${result.changed === result.requested ? "" : ` (${result.requested - result.changed} already in that state or outside this chapter)`}.`,
      );
      selection.clear();
      load();
    } catch (err) {
      setError(err.message || "Couldn't change publication status for the selected records.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function togglePublish(item) {
    setError("");
    try {
      await ceephysicsApi.patch(`/admin/grade12/${kind.slug}/${item.id}/`, {
        status: item.status === "published" ? "draft" : "published",
      });
      load();
    } catch (err) {
      setError(err.message || "Couldn't change publication status.");
    }
  }

  async function move(item, delta) {
    setError("");
    try {
      await ceephysicsApi.patch(`/admin/grade12/${kind.slug}/${item.id}/`, {
        order: Math.max(0, (item.order || 0) + delta),
      });
      load();
    } catch (err) {
      setError(err.message || "Couldn't reorder.");
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete this ${kind.singular}? This cannot be undone.`)) return;
    setError("");
    try {
      await ceephysicsApi.del(`/admin/grade12/${kind.slug}/${item.id}/`);
      load();
    } catch (err) {
      setError(err.message || "Couldn't delete.");
    }
  }

  const topicOptions = useMemo(() => topics.map((t) => ({ id: t.id, label: t.name })), [topics]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-[var(--color-text)]">
            {kind.icon} {kind.title}
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-[var(--color-text-muted)]">{kind.blurb}</p>
        </div>
        <Link href={`/ceephysics/grade12/${kind.slug}/bulk-import`} className="hm-btn-primary text-xs">
          Bulk import JSON
        </Link>
      </div>

      {error && <p className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700">{error}</p>}

      <div className="hm-card flex flex-col gap-3 p-4">
        <label className="text-xs font-semibold text-[var(--color-text)]">Chapter</label>
        <SearchableSelect options={chapters} value={chapterId} onChange={setChapterId} placeholder="Choose a Grade-XII chapter" />
        {chapterId && (
          <div className="flex flex-wrap gap-2">
            <select value={topicFilter} onChange={(e) => setTopicFilter(e.target.value)} className="hm-input text-xs">
              <option value="">All topics</option>
              {topicOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="hm-input text-xs">
              <option value="">All statuses</option>
              <option value="draft">Draft only</option>
              <option value="published">Published only</option>
            </select>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="hm-input text-xs"
            />
          </div>
        )}
      </div>

      {chapterId && (
        <form onSubmit={handleCreate} className="hm-card flex flex-col gap-2 p-4">
          <h2 className="text-xs font-bold text-[var(--color-text)]">Add a {kind.singular}</h2>
          {kind.createFields.map((f) =>
            f.type === "textarea" ? (
              <textarea
                key={f.key}
                value={draft[f.key] || ""}
                onChange={(e) => setDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.label}
                rows={f.rows || 2}
                className="hm-input text-xs"
              />
            ) : f.type === "select" ? (
              <select
                key={f.key}
                value={draft[f.key] || ""}
                onChange={(e) => setDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                className="hm-input text-xs"
              >
                <option value="">{f.label}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                key={f.key}
                value={draft[f.key] || ""}
                onChange={(e) => setDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.label}
                className="hm-input text-xs"
              />
            ),
          )}
          <button type="submit" disabled={creating} className="hm-btn-outline self-start text-xs">
            {creating ? "Adding..." : `Add as draft`}
          </button>
        </form>
      )}

      {!chapterId && (
        <p className="text-xs text-[var(--color-text-muted)]">Choose a chapter to manage its {kind.title.toLowerCase()}.</p>
      )}

      {chapterId && loading && <p className="text-xs text-[var(--color-text-muted)]">Loading...</p>}

      {chapterId && !loading && items.length === 0 && (
        <p className="text-xs text-[var(--color-text-muted)]">
          Nothing here yet. Add one above, or bulk import a JSON file.
        </p>
      )}

      {bulkNote && (
        <p className="rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{bulkNote}</p>
      )}

      {chapterId && !loading && (
        <BulkPublishBar
          count={selection.ids.length}
          total={items.length}
          allSelected={selection.allSelected}
          onToggleAll={selection.toggleAll}
          onPublish={() => runBulk("publish")}
          onUnpublish={() => runBulk("unpublish")}
          onClear={selection.clear}
          busy={bulkBusy}
          noun={kind.title.toLowerCase()}
        />
      )}

      <div className="flex flex-col gap-2">
        {items.map((item) => (
          <div key={item.id} className="hm-card flex flex-wrap items-start justify-between gap-3 p-3">
            <input
              type="checkbox"
              checked={selection.selected.has(item.id)}
              onChange={() => selection.toggle(item.id)}
              className="mt-1 h-4 w-4 shrink-0"
              aria-label={`Select this ${kind.singular}`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={item.status} />
                <OriginBadge origin={item.content_origin} />
                {item.topic_name && (
                  <span className="rounded bg-[var(--color-surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-text-muted)]">
                    {item.topic_name}
                  </span>
                )}
                <span className="text-[10px] text-[var(--color-text-muted)]">order {item.order}</span>
              </div>
              {/* G12-5B: both of these passed `text=` while MixedMathText
                  reads `html=`, so the prop was undefined and the
                  component returned null -- every title and subtitle in
                  this list rendered as nothing. */}
              <div className="mt-1 text-xs font-semibold text-[var(--color-text)]">
                <MixedMathText html={String(item[kind.titleField] || "(untitled)")} />
              </div>
              {item[kind.subtitleField] && (
                <div className="mt-1 line-clamp-2 text-[11px] text-[var(--color-text-muted)]">
                  <MixedMathText html={String(item[kind.subtitleField])} />
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1">
              {/* G12-WP1A: until Phase 6 there was no way to correct an
                  imported record here at all -- a typo meant Django admin
                  or re-importing the batch. */}
              <Link href={`/ceephysics/grade12/${kind.slug}/${item.id}`} className="hm-btn-outline text-xs">
                Edit
              </Link>
              <button type="button" onClick={() => move(item, -1)} className="hm-btn-outline px-2 text-xs" title="Move up">
                ↑
              </button>
              <button type="button" onClick={() => move(item, 1)} className="hm-btn-outline px-2 text-xs" title="Move down">
                ↓
              </button>
              <button type="button" onClick={() => togglePublish(item)} className="hm-btn-outline text-xs">
                {item.status === "published" ? "Unpublish" : "Publish"}
              </button>
              <button type="button" onClick={() => remove(item)} className="hm-btn-outline text-xs text-rose-600">
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
