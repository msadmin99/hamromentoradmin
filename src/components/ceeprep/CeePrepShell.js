"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCeePrepAuth } from "@/lib/ceeprep-auth-context";

const NAV_ITEMS = [
  { href: "/ceeprep", label: "Overview", icon: "📊" },
  { href: "/ceeprep/content", label: "Courses & Lectures", icon: "🎓" },
  { href: "/ceeprep/grade12", label: "Grade-XII Module", icon: "🆓" },
  { href: "/ceeprep/qbank", label: "QBank", icon: "📘" },
  { href: "/ceeprep/qad", label: "QAD Sets", icon: "🧩" },
  { href: "/ceeprep/payments", label: "Payments & Subscriptions", icon: "💰" },
  { href: "/ceeprep/plans", label: "Plans & Payment Methods", icon: "💳" },
  { href: "/ceeprep/notices", label: "Notices", icon: "🔔" },
  { href: "/ceeprep/offers", label: "Offers", icon: "🎁" },
  { href: "/ceeprep/students", label: "Students", icon: "🧑‍🎓" },
  { href: "/ceeprep/devices", label: "Devices", icon: "🔐" },
];

function SidebarContent({ pathname, onNavigate }) {
  return (
    <>
      <div className="flex items-center gap-2 px-5 py-5">
        <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-brand-blue text-xs font-extrabold text-white">CP</span>
        <span className="text-sm font-extrabold text-[var(--color-text)]">CEE Prep Admin</span>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 px-3 pb-4">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/ceeprep" ? pathname === "/ceeprep" : pathname.startsWith(item.href);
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
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional full reload between the two independent auth contexts, see ceeprep/login/page.jsx */}
        <a href="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]">
          ← Switch to DrGutka
        </a>
      </div>
    </>
  );
}

export default function CeePrepShell({ children }) {
  const pathname = usePathname();
  const { user, logout } = useCeePrepAuth();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileNavOpen(false);
  }

  function handleLogout() {
    logout();
    router.push("/ceeprep/login");
  }

  return (
    <div className="flex min-h-screen">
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

      <div className="flex min-w-0 flex-1 flex-col">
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
        <main className="flex-1 overflow-y-auto bg-[var(--color-surface-muted)]">{children}</main>
      </div>
    </div>
  );
}
