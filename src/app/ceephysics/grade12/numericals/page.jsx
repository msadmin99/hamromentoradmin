"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

function useGradeXiiChapters() {
  const [chapters, setChapters] = useState([]);
  useEffect(() => {
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ]).then(([units, subjects, allChapters]) => {
      const xiiUnitIds = new Set(units.filter((u) => u.grade_classification === "xii").map((u) => u.id));
      const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]));
      const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
      setChapters(
        allChapters
          .filter((c) => xiiUnitIds.has(c.unit))
          .map((c) => {
            const unit = unitById[c.unit];
            const subject = unit ? subjectById[unit.subject] : null;
            return { ...c, label: [subject?.name, unit?.name, c.name].filter(Boolean).join(" › ") };
          }),
      );
    });
  }, []);
  return chapters;
}

function NewNumericalForm({ chapters }) {
  const router = useRouter();
  const [chapterId, setChapterId] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!chapterId && chapters.length) setChapterId(String(chapters[0].id));
  }, [chapters, chapterId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const created = await ceephysicsApi.post("/admin/grade12/numericals/", {
        chapter: Number(chapterId), title, question_text: "",
      });
      router.push(`/ceephysics/grade12/numericals/${created.id}`);
    } catch (err) {
      setError(err.message || "Couldn't create the numerical.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-wrap items-end gap-2 p-4">
      <div className="flex-1">
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Chapter</label>
        <select required value={chapterId} onChange={(e) => setChapterId(e.target.value)} className="hm-input">
          <option value="" disabled>Select a Grade-XII chapter</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>
      <div className="flex-1">
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Title</label>
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Projectile Range on an Incline" className="hm-input" />
      </div>
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting || !chapters.length} className="hm-btn-primary text-xs">
        {submitting ? "Creating..." : "+ New numerical"}
      </button>
    </form>
  );
}

function GradeXiiNumericalsContent() {
  const chapters = useGradeXiiChapters();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [browseChapterId, setBrowseChapterId] = useState("");
  const [browseTopic, setBrowseTopic] = useState("");
  const [browseSubtopic, setBrowseSubtopic] = useState("");
  const [browseTopics, setBrowseTopics] = useState([]);
  const [browseSubtopics, setBrowseSubtopics] = useState([]);
  const [loading, setLoading] = useState(true);

  // 2026-12-20 (owner-reported): a chapter can hold 50-100 numericals --
  // this Chapter -> Topic -> Subtopic filter chain narrows that list the
  // same way the Classification tab lets you tag one, reusing the same
  // optional curriculum fields.
  useEffect(() => {
    const request = browseChapterId ? ceephysicsApi.get(`/admin/content-topics/?chapter=${browseChapterId}`) : Promise.resolve([]);
    request.then(setBrowseTopics).catch(() => setBrowseTopics([]));
  }, [browseChapterId]);

  useEffect(() => {
    const request = browseTopic ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${browseTopic}`) : Promise.resolve([]);
    request.then(setBrowseSubtopics).catch(() => setBrowseSubtopics([]));
  }, [browseTopic]);

  function changeBrowseChapter(value) {
    setBrowseChapterId(value);
    setBrowseTopic("");
    setBrowseSubtopic("");
  }

  function changeBrowseTopic(value) {
    setBrowseTopic(value);
    setBrowseSubtopic("");
  }

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (browseChapterId) params.set("chapter", browseChapterId);
    if (browseTopic) params.set("topic", browseTopic);
    if (browseSubtopic) params.set("subtopic", browseSubtopic);
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    const qs = params.toString();
    ceephysicsApi.get(`/admin/grade12/numericals/${qs ? `?${qs}` : ""}`).then(setRows).finally(() => setLoading(false));
  }

  useEffect(load, [browseChapterId, browseTopic, browseSubtopic, search, status]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Grade-XII Physics</Link>
      <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII Numerical Solutions</h1>
      <NewNumericalForm chapters={chapters} />

      <div className="hm-card flex flex-col gap-2 p-4">
        <p className="text-xs font-semibold text-[var(--color-text-muted)]">Browse / find</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select value={browseChapterId} onChange={(e) => changeBrowseChapter(e.target.value)} className="hm-input">
            <option value="">All chapters</option>
            {chapters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <select value={browseTopic} onChange={(e) => changeBrowseTopic(e.target.value)} disabled={!browseChapterId} className="hm-input">
            <option value="">All topics</option>
            {browseTopics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select value={browseSubtopic} onChange={(e) => setBrowseSubtopic(e.target.value)} disabled={!browseTopic} className="hm-input">
            <option value="">All subtopics</option>
            {browseSubtopics.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title..." className="hm-input flex-1" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="hm-input w-auto">
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No numerical solutions match.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-[var(--color-text-muted)]">{rows.length} result{rows.length === 1 ? "" : "s"}</p>
          {rows.map((n) => (
            <Link key={n.id} href={`/ceephysics/grade12/numericals/${n.id}`} className="hm-card flex items-center justify-between p-4 hover:bg-[var(--color-surface-muted)]">
              <div>
                <p className="text-sm font-semibold text-[var(--color-text)]">{n.title}</p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {n.chapter_name}
                  {n.topic_name ? ` › ${n.topic_name}` : ""}
                  {n.subtopic_name ? ` › ${n.subtopic_name}` : ""}
                  {" · "}{n.difficulty} {n.marks ? `· ${n.marks} marks` : ""} {n.neb_year ? `· NEB ${n.neb_year}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {n.is_free_preview && <span className="rounded-full bg-brand-blue/10 px-2.5 py-1 font-bold uppercase text-brand-blue">Free sample</span>}
                <span className={`rounded-full px-2.5 py-1 font-bold uppercase ${n.status === "published" ? "bg-brand-green-light text-brand-green" : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"}`}>
                  {n.status}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsGrade12NumericalsPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <GradeXiiNumericalsContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
