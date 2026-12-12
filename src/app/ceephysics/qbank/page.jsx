"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Unified QBank navigation (2026-12-09): /ceephysics/qbank itself is
// no longer a page with its own tab-switcher and inline Subject/
// Chapter creation forms (those duplicated Curriculum Management and
// were never part of the owner's own 5-section navigation: Overview/
// Question Library/Academic Review/Bulk Import/Import History). Old
// links/bookmarks to this bare path still land somewhere real.
export default function QbankRootRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/ceephysics/qbank/overview");
  }, [router]);
  return null;
}
