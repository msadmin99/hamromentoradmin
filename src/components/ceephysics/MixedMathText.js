"use client";

import { useEffect, useRef } from "react";
import renderMathInElement from "katex/contrib/auto-render";

// CP-QB08A: question_text/option_N/explanation strings are mixed prose
// with inline $...$ (and occasionally $$...$$) LaTeX segments, already
// sanitized server-side at preview time (qbank/bulk_import.py's own
// _sanitize_raw_text_fields -- same allow-listed HTML every other
// dangerouslySetInnerHTML preview in this app already trusts, e.g.
// ExplanationBlockPreview). LatexPreview.js (katex.renderToString on
// the whole string) only works for a block that *is* one LaTeX
// expression -- it was never meant for this. The mobile app's own
// MathText.tsx solves the identical problem by running KaTeX's
// auto-render extension over real DOM content, walking past plain text
// and only touching $...$/$$...$$ segments -- this mirrors that
// approach for the browser instead of a WebView.
export default function MixedMathText({ html, className, style, as: Tag = "span" }) {
  const ref = useRef(null);

  // CP-QB08A follow-up: deliberately no dependency array. React resets
  // this span's innerHTML back to the raw `html` string on *every*
  // commit that touches this fiber -- not only when `html` itself
  // changes -- because dangerouslySetInnerHTML is reapplied as part of
  // ordinary reconciliation, independent of our own prop's identity.
  // An unrelated sibling re-render (e.g. toggling a different row's
  // "Preview" in BulkImportMcq) was enough to silently wipe already-
  // katexified rows back to raw source, since a `[html]`-gated effect
  // never re-fired to reprocess them. Re-running on every render keeps
  // this component idempotent against that reset instead of assuming
  // "html unchanged" means "DOM unchanged".
  useEffect(() => {
    if (!ref.current) return;
    try {
      renderMathInElement(ref.current, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true },
        ],
        throwOnError: false,
      });
    } catch {
      // a single malformed delimiter pair must never blank the whole
      // row -- the surrounding plain text (already set via
      // dangerouslySetInnerHTML below) stays visible either way.
    }
  });

  if (!html) return null;

  return <Tag ref={ref} className={className} style={style} dangerouslySetInnerHTML={{ __html: html }} />;
}
