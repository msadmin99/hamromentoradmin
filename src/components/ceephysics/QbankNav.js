"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Unified QBank navigation (Professional QBank UI/UX Correction and
// Final Redesign, Section 1, 2026-12-09): exactly the five sections
// the owner named -- Overview/Question Library/Academic Review/Bulk
// Import/Import History -- as one persistent bar rendered identically
// on every QBank page, so moving between them reads as one workspace
// instead of separately-assembled pages. Each page keeps its own
// create/import action button in its own header (consistent
// placement, not literally the same button), per the directive's own
// "consistent action-button placement" wording.

const SECTIONS = [
  { href: "/ceephysics/qbank/overview", label: "Overview" },
  { href: "/ceephysics/qbank/library", label: "Question Library" },
  { href: "/ceephysics/qbank/review-queue", label: "Academic Review" },
  { href: "/ceephysics/qbank/bulk-import", label: "Bulk Import" },
  { href: "/ceephysics/qbank/import-history", label: "Import History" },
  // QB-008 (CP-QB02, owner-approved addition to this nav bar): the one
  // admin-editable home for depth/scoring configuration.
  { href: "/ceephysics/qbank/academic-settings", label: "Academic Settings" },
  // QB-DUP Phase 2 (2026-12-28): deleting a question is now reversible,
  // which is only true in practice if the admin can find what they
  // deleted -- so the Trash sits in the same nav bar as everything else.
  { href: "/ceephysics/qbank/trash", label: "Trash" },
];

export default function QbankNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-1 border-b border-[var(--color-border)]">
      {SECTIONS.map((s) => {
        const active = pathname === s.href || pathname?.startsWith(`${s.href}/`);
        return (
          <Link
            key={s.href}
            href={s.href}
            className={`px-3 py-2 text-xs font-semibold ${
              active ? "border-b-2 border-brand-blue text-brand-blue" : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}
