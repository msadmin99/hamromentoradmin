"use client";

import { useEffect } from "react";

// Same mousedown-listener pattern already used inline by
// components/examManagement/RowActionsMenu.js, factored out so new
// dropdowns (e.g. SearchableSelect) don't have to re-implement it.
export default function useClickOutside(ref, enabled, onOutside) {
  useEffect(() => {
    if (!enabled) return undefined;
    function onDocClick(e) {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [ref, enabled, onOutside]);
}
