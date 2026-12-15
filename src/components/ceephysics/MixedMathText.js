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
export default function MixedMathText({ html, className }) {
  const ref = useRef(null);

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
  }, [html]);

  if (!html) return null;

  return <span ref={ref} className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
