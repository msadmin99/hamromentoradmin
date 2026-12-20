"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useClickOutside from "@/lib/useClickOutside";

// 2026-12-20 (owner-reported): plain native <select> boxes don't scale
// past a handful of options -- a Grade-XII chapter/topic picker can
// easily have 20-30+ entries, and there was no way to type to filter.
// This is the first reusable type-to-filter combobox in the admin (see
// research: none existed before, no headless/combobox library is
// installed) -- deliberately dependency-free, built the same way as
// the project's own RowActionsMenu click-outside pattern.
//
// options: [{ id, label }]. value/onChange use the same id shape a
// native <select> would (string or number, "" for none).
// emptyOptionLabel, when given, adds a leading "— Clear —"-style option
// with id "".
export default function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  emptyOptionLabel,
  disabled = false,
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useClickOutside(containerRef, open, () => setOpen(false));

  const allOptions = useMemo(
    () => (emptyOptionLabel ? [{ id: "", label: emptyOptionLabel }, ...options] : options),
    [options, emptyOptionLabel],
  );
  const selected = allOptions.find((o) => String(o.id) === String(value ?? ""));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allOptions;
    return allOptions.filter((o) => o.label.toLowerCase().includes(q));
  }, [allOptions, query]);

  // Reset the search/highlight on open -- adjusting state during render
  // (React's own recommended pattern for "reset on prop change") rather
  // than an effect; the effect below is left only for the real
  // imperative side effect, focusing the input.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setHighlighted(0);
    }
  }

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  function select(opt) {
    onChange(opt.id);
    setOpen(false);
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[highlighted]) select(filtered[highlighted]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="hm-input flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={`truncate ${selected?.label ? "text-[var(--color-text)]" : "text-[var(--color-text-muted)]"}`}>
          {selected?.label || placeholder}
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 opacity-60" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full min-w-[240px] overflow-hidden rounded-xl border border-[var(--color-border)] bg-white shadow-lg">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlighted(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Type to search..."
            className="w-full border-b border-[var(--color-border)] px-3 py-2 text-sm outline-none"
          />
          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 && <li className="px-3 py-2 text-xs text-[var(--color-text-muted)]">No matches.</li>}
            {filtered.map((o, i) => (
              <li
                key={o.id === "" ? "__empty__" : o.id}
                role="option"
                aria-selected={String(o.id) === String(value ?? "")}
                onMouseEnter={() => setHighlighted(i)}
                onClick={() => select(o)}
                className={`cursor-pointer px-3 py-2 text-sm ${i === highlighted ? "bg-[var(--color-surface-muted)]" : ""} ${
                  String(o.id) === String(value ?? "") ? "font-semibold text-brand-blue" : "text-[var(--color-text)]"
                }`}
              >
                {o.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
