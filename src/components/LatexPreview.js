"use client";

import { useMemo } from "react";
import katex from "katex";

// QB-051/104 (CP-QB03): displayMode now a real prop instead of always
// false -- the confirmed mismatch was that this preview always rendered
// inline regardless of caller, while the Android renderer always
// rendered display math regardless of block type. Callers must now
// explicitly say which one a given block type actually means (see
// ExplanationPreview.js/ExplanationBuilder.js's own callers).
export default function LatexPreview({ value, displayMode = false }) {
  const html = useMemo(() => {
    if (!value?.trim()) return "";
    try {
      return katex.renderToString(value, { throwOnError: false, displayMode });
    } catch {
      return "";
    }
  }, [value, displayMode]);

  if (!html) return null;

  return (
    <div
      className="mt-1.5 overflow-x-auto rounded-lg bg-[var(--color-surface-muted)] px-3 py-2 text-sm"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
