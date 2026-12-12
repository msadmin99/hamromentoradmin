"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import QbankNav from "@/components/ceephysics/QbankNav";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// Curriculum-based navigation, items 3-4 (Professional QBank UI/UX
// Redesign, 2026-12-09): this used to be a tab with its own Subject/
// Chapter *creation* forms, duplicating what Curriculum Management
// already owns. The owner's own explicit instruction was to remove
// that duplication and reuse the existing hierarchy instead -- so
// this is now browse-only (find a QBank chapter, go manage its
// questions) with a direct link out to Curriculum Management for any
// actual Subject/Unit/Chapter/Topic/Subtopic edit. Nothing here
// deletes or hides existing QBank subjects/chapters -- browsing is
// unchanged, only the duplicate creation UI is gone.

const PROGRAMME_LABEL = { cee: "CEE", grade_xii: "Grade XII", grade_xi: "Grade XI (reserved)" };

function SubjectRow({ subject }) {
  const [expanded, setExpanded] = useState(false);
  const [chapters, setChapters] = useState([]);
  const [loaded, setLoaded] = useState(false);

  function toggle() {
    setExpanded((v) => !v);
    if (!loaded) {
      ceephysicsApi.get(`/admin/qbank/chapters/?subject=${subject.id}`).then((data) => { setChapters(data); setLoaded(true); });
    }
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-[var(--color-text)]">{subject.name}</p>
          {subject.programme !== "cee" && (
            <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[9px] font-bold uppercase text-brand-blue">
              {PROGRAMME_LABEL[subject.programme] || subject.programme}
            </span>
          )}
        </div>
        <button onClick={toggle} className="hm-btn-outline text-xs">{expanded ? "Close" : "Chapters"}</button>
      </div>
      {expanded && (
        <div className="mt-3 flex flex-col gap-1 border-t border-[var(--color-border)] pt-3">
          {chapters.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">No chapters yet -- add one via Curriculum Management.</p>
          ) : chapters.map((c) => (
            <Link key={c.id} href={`/ceephysics/qbank/chapters/${c.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]">
              <span>{c.name}</span>
              <span className="text-xs text-brand-blue">Manage questions →</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function ChaptersContent() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [programmeFilter, setProgrammeFilter] = useState("all");

  useEffect(() => {
    ceephysicsApi.get("/admin/qbank/subjects/").then(setSubjects).finally(() => setLoading(false));
  }, []);

  const filtered = subjects.filter((s) => {
    // Programme correction (2026-12-09): Grade XI is reserved, not yet
    // in routine use -- hidden from this browse view by design, same
    // as it's no longer offered in any creation control. Any existing
    // Grade XI records are untouched in the database, just not
    // surfaced here.
    if (s.programme === "grade_xi") return false;
    if (programmeFilter !== "all" && s.programme !== programmeFilter) return false;
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <QbankNav />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Chapters</h1>
        <Link href="/ceephysics/curriculum" className="hm-btn-outline text-xs">Manage curriculum hierarchy →</Link>
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">
        Browse existing QBank subjects and chapters here. To add or edit a Subject/Unit/Chapter/Topic/Subtopic, use
        Curriculum Management -- QBank reuses that hierarchy rather than keeping a separate one.
      </p>
      <div className="flex flex-wrap gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search subjects..." className="hm-input flex-1" />
        <select value={programmeFilter} onChange={(e) => setProgrammeFilter(e.target.value)} className="hm-input w-auto">
          <option value="all">All programmes</option>
          <option value="cee">CEE</option>
          <option value="grade_xii">Grade XII</option>
        </select>
      </div>
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No subjects match.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((s) => <SubjectRow key={s.id} subject={s} />)}
        </div>
      )}
    </div>
  );
}

export default function QbankChaptersPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <ChaptersContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
