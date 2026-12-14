"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCeePhysicsAuth } from "@/lib/ceephysics-auth-context";

// v2.1 continuation: every section below now has a real page -- the
// central-admin vertical slice (content, QBank, QAD, Grade-XII, plans,
// payments, notices, offers, students, devices) is complete. See
// CEE_PHYSICS_PROJECT_EXECUTION.md for the full build/verification
// history of each. G12-CP04 (2026-12-10): "Grade-XII Physics" is now
// the independent premium package's own dashboard (nine sections --
// content, numericals, notes, past questions, MCQ, live classes,
// packages, students), not the old always-free module settings page;
// its sub-pages aren't all in this top-level sidebar (reachable from
// the dashboard's own section cards instead, to keep this list short).
const NAV_ITEMS = [
  { href: "/ceephysics", label: "Overview", icon: "📊" },
  { href: "/ceephysics/curriculum", label: "Curriculum Management", icon: "🗂️" },
  { href: "/ceephysics/lectures", label: "Lecture & Course Management", icon: "🎓" },
  { href: "/ceephysics/qbank", label: "QBank", icon: "📘" },
  { href: "/ceephysics/qad", label: "QAD Sets", icon: "🧩" },
  { href: "/ceephysics/media", label: "Academic Media Library", icon: "🖼️" },
  { href: "/ceephysics/pyq", label: "Physics PYQs", icon: "📝" },
  { href: "/ceephysics/grade12", label: "Grade-XII Physics", icon: "🎒" },
  { href: "/ceephysics/payments", label: "Payments & Subscriptions", icon: "💰" },
  { href: "/ceephysics/plans", label: "Plans & Payment Methods", icon: "💳" },
  { href: "/ceephysics/notices", label: "Notices", icon: "🔔" },
  { href: "/ceephysics/offers", label: "Offers", icon: "🏷️" },
  { href: "/ceephysics/students", label: "Students", icon: "🧑‍🎓" },
  { href: "/ceephysics/trials", label: "Trial Review & Settings", icon: "⏳" },
  { href: "/ceephysics/devices", label: "Devices", icon: "🔐" },
  { href: "/ceephysics/account-deletion", label: "Account Deletion", icon: "🗑️" },
  { href: "/ceephysics/website-content", label: "Website Content", icon: "🌐" },
  { href: "/ceephysics/settings", label: "Faculty & Support Info", icon: "⚙️" },
];

function SidebarContent({ pathname, onNavigate }) {
  return (
    <>
      <div className="flex items-center gap-2 px-5 py-5">
        <Image src="/ceephysics/logo.png" alt="" width={28} height={28} className="flex-none rounded-full" />
        <span className="text-sm font-extrabold text-[var(--color-text)]">CEE Physics Admin</span>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 px-3 pb-4">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/ceephysics" ? pathname === "/ceephysics" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                active ? "bg-brand-blue/10 text-brand-blue" : "text-[var(--color-text)]/80 hover:bg-[var(--color-surface-muted)]"
              }`}
            >
              <span className="flex h-5 w-5 flex-none items-center justify-center text-base leading-none">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="px-3 pb-3">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional full reload between independent auth contexts, see ceephysics/login/page.jsx */}
        <a href="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]">
          ← Switch to DrGutka
        </a>
      </div>
    </>
  );
}

export default function CeePhysicsShell({ children }) {
  const pathname = usePathname();
  const { user, logout } = useCeePhysicsAuth();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileNavOpen(false);
  }

  function handleLogout() {
    logout();
    router.push("/ceephysics/login");
  }

  return (
    // Responsive layout pass (item 16, 2026-12-09): was `min-h-screen`,
    // which let the whole page (sidebar included) grow with content
    // height instead of giving the sidebar and main content their own
    // independent scroll regions -- so a tall page scrolled the
    // sidebar out of view with it, not actually "persistent." `h-screen
    // overflow-hidden` fixes the shell to the viewport; `<aside>` and
    // `<main>` below each keep their own `overflow-y-auto`.
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden w-64 flex-none flex-col overflow-y-auto border-r border-[var(--color-border)] bg-white lg:flex">
        <SidebarContent pathname={pathname} />
        <div className="border-t border-[var(--color-border)] px-4 py-3">
          <button onClick={handleLogout} className="flex items-center gap-2 text-xs font-semibold text-brand-red">
            ⏻ Log out
          </button>
        </div>
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-white shadow-xl">
            <SidebarContent pathname={pathname} onNavigate={() => setMobileNavOpen(false)} />
            <div className="border-t border-[var(--color-border)] px-4 py-3">
              <button onClick={handleLogout} className="flex items-center gap-2 text-xs font-semibold text-brand-red">
                ⏻ Log out
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-white px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] lg:hidden"
          >
            ☰
          </button>
          <span className="text-sm text-[var(--color-text-muted)]">{user?.username}</span>
        </header>
        {/* WEB-CP19K: the one and only scroll container for every /ceephysics
            page -- min-h-0 here is the defensive belt-and-suspenders half of
            that contract: it stops this column's own height from ever being
            pulled taller than the viewport by a page's content (which is
            exactly what let /ceephysics/lectures/course/[planId] etc. render
            as a static, unscrollable page), so flex-1+overflow-y-auto below
            always has a real, bounded box to scroll within. */}
        <main className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-surface-muted)]">{children}</main>
      </div>
    </div>
  );
}
