"use client";

import { useCallback, useMemo, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

/**
 * G12-7TAB (2026-12-30, owner-requested): select many Grade-XII academic
 * records and publish or unpublish them in one action.
 *
 * Shared by every academic list (Formulas / Derivations / Q & A via
 * AcademicContentManager, Numericals via the numericals page) so the
 * four lists cannot drift apart. The per-row Publish button is kept as
 * it was -- this is an addition, not a replacement.
 *
 * Selection deliberately lives in the list component and is pruned
 * whenever the visible rows change, so a filter change can never leave a
 * now-hidden id selected and silently published.
 */

export function useBulkSelection(items) {
  const [selected, setSelected] = useState(() => new Set());

  // Prune during render (React's own "reset state on prop change"
  // pattern, already used by NumericalsTable) rather than in an effect:
  // this project's react-hooks/set-state-in-effect rule rejects the
  // effect version, and this way the pruned set is used in the very
  // render where `items` changed.
  const [itemsSeen, setItemsSeen] = useState(items);
  if (items !== itemsSeen) {
    setItemsSeen(items);
    const visible = new Set(items.map((item) => item.id));
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }

  const toggle = useCallback((id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);

  const toggleAll = useCallback(() => {
    setSelected((prev) => (prev.size === items.length ? new Set() : new Set(items.map((item) => item.id))));
  }, [items]);

  const allSelected = items.length > 0 && selected.size === items.length;
  const ids = useMemo(() => [...selected], [selected]);

  return { selected, ids, toggle, toggleAll, clear, allSelected };
}

/** POST the bulk status change. `slug` is the admin list slug. */
export function bulkSetStatus({ slug, chapterId, ids, action }) {
  return ceephysicsApi.post(`/admin/grade12/${slug}/bulk-status/`, {
    chapter: Number(chapterId),
    ids,
    action,
  });
}

export function BulkPublishBar({ count, total, allSelected, onToggleAll, onPublish, onUnpublish, onClear, busy, noun }) {
  if (total === 0) return null;
  return (
    <div className="hm-card flex flex-wrap items-center gap-2 p-3">
      <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
        <input type="checkbox" checked={allSelected} onChange={onToggleAll} className="h-4 w-4" />
        Select all {total} in this filter
      </label>
      <span className="text-xs text-[var(--color-text-muted)]">
        {count === 0 ? `No ${noun} selected` : `${count} selected`}
      </span>
      <div className="ml-auto flex flex-wrap gap-1">
        <button
          type="button"
          disabled={busy || count === 0}
          onClick={onPublish}
          className="hm-btn-primary text-xs disabled:opacity-40"
        >
          {busy ? "Working..." : "Publish selected"}
        </button>
        <button
          type="button"
          disabled={busy || count === 0}
          onClick={onUnpublish}
          className="hm-btn-outline text-xs disabled:opacity-40"
        >
          Unpublish selected
        </button>
        <button
          type="button"
          disabled={busy || count === 0}
          onClick={onClear}
          className="hm-btn-outline text-xs disabled:opacity-40"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
