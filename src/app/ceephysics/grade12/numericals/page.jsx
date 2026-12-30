"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import SearchableSelect from "@/components/ceephysics/SearchableSelect";
import NumericalsTable from "@/components/ceephysics/NumericalsTable";
import { BulkPublishBar, bulkSetStatus, useBulkSelection } from "@/components/ceephysics/bulkPublish";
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

// 2026-12-20 (owner-reported, "seems unprofessional developed"): the old
// page had two separate "Chapter" <select> boxes stacked on top of each
// other -- one to pick where a new numerical goes, one to filter the
// list below -- easy to confuse as the same control. Merged into one
// Chapter picker that drives both: it's the chapter new numericals get
// created into AND what Topic/Subtopic/the table below are scoped to.
function NewNumericalInline({ chapterId }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!chapterId) return;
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
    <form onSubmit={handleSubmit} className="flex flex-1 flex-wrap items-end gap-2">
      <div className="min-w-[220px] flex-1">
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">New numerical title</label>
        <input
          required
          disabled={!chapterId}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={chapterId ? "e.g. Projectile Range on an Incline" : "Pick a chapter first"}
          className="hm-input disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
      {error && <p className="w-full text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting || !chapterId} className="hm-btn-primary text-xs">
        {submitting ? "Creating..." : "+ New numerical"}
      </button>
    </form>
  );
}

function GradeXiiNumericalsContent() {
  const chapters = useGradeXiiChapters();
  const chapterOptions = useMemo(() => chapters.map((c) => ({ id: c.id, label: c.label })), [chapters]);

  const [chapterId, setChapterId] = useState("");
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNote, setBulkNote] = useState("");
  const [bulkError, setBulkError] = useState("");

  // G12-7TAB (2026-12-30): bulk publish/unpublish, same shared helpers
  // the other three academic lists use. Chapter-scoped by the backend,
  // so the bar only appears once a chapter is chosen.
  const selection = useBulkSelection(rows);

  // Topic/Subtopic are chapter-scoped (2026-12-20: narrows 50-100
  // numericals per chapter down to one topic's subset) -- cascading
  // fetch, same pattern as the Builder's Classification tab.
  useEffect(() => {
    const request = chapterId ? ceephysicsApi.get(`/admin/content-topics/?chapter=${chapterId}`) : Promise.resolve([]);
    request.then(setTopics).catch(() => setTopics([]));
  }, [chapterId]);

  useEffect(() => {
    const request = topic ? ceephysicsApi.get(`/admin/content-subtopics/?topic=${topic}`) : Promise.resolve([]);
    request.then(setSubtopics).catch(() => setSubtopics([]));
  }, [topic]);

  function changeChapter(value) {
    setChapterId(value);
    setTopic("");
    setSubtopic("");
  }

  function changeTopic(value) {
    setTopic(value);
    setSubtopic("");
  }

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (chapterId) params.set("chapter", chapterId);
    if (topic) params.set("topic", topic);
    if (subtopic) params.set("subtopic", subtopic);
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    const qs = params.toString();
    ceephysicsApi.get(`/admin/grade12/numericals/${qs ? `?${qs}` : ""}`).then(setRows).finally(() => setLoading(false));
  }

  useEffect(load, [chapterId, topic, subtopic, search, status]);

  async function runBulk(action) {
    if (!chapterId || selection.ids.length === 0) return;
    const verb = action === "publish" ? "Publish" : "Unpublish";
    if (!window.confirm(`${verb} ${selection.ids.length} numerical solution(s) in this chapter?`)) return;
    setBulkBusy(true);
    setBulkError("");
    setBulkNote("");
    try {
      const result = await bulkSetStatus({ slug: "numericals", chapterId, ids: selection.ids, action });
      setBulkNote(
        `${verb}ed ${result.changed} of ${result.requested} selected numerical solutions` +
          `${result.changed === result.requested ? "" : ` (${result.requested - result.changed} already in that state or outside this chapter)`}.`,
      );
      selection.clear();
      load();
    } catch (err) {
      setBulkError(err.message || "Couldn't change publication status for the selected records.");
    } finally {
      setBulkBusy(false);
    }
  }

  const topicOptions = useMemo(() => topics.map((t) => ({ id: t.id, label: t.name })), [topics]);
  const subtopicOptions = useMemo(() => subtopics.map((s) => ({ id: s.id, label: s.name })), [subtopics]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Grade-XII Physics</Link>
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-[var(--color-text)]">Grade-XII Numerical Solutions</h1>
        <Link href="/ceephysics/grade12/numericals/bulk-import" className="hm-btn-outline text-xs">Bulk Import</Link>
      </div>

      <div className="hm-card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-80">
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Chapter</label>
            <SearchableSelect
              value={chapterId}
              onChange={changeChapter}
              options={chapterOptions}
              emptyOptionLabel="All chapters"
              placeholder="All chapters"
            />
          </div>
          <NewNumericalInline chapterId={chapterId} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Topic</label>
            <SearchableSelect
              value={topic}
              onChange={changeTopic}
              options={topicOptions}
              emptyOptionLabel="All topics"
              placeholder={chapterId ? "All topics" : "Pick a chapter first"}
              disabled={!chapterId}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Subtopic</label>
            <SearchableSelect
              value={subtopic}
              onChange={setSubtopic}
              options={subtopicOptions}
              emptyOptionLabel="All subtopics"
              placeholder={topic ? "All subtopics" : "Pick a topic first"}
              disabled={!topic}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Search title</label>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title..." className="hm-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="hm-input">
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>
      </div>

      {bulkError && <p className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700">{bulkError}</p>}
      {bulkNote && <p className="rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{bulkNote}</p>}

      {chapterId && !loading && (
        <BulkPublishBar
          count={selection.ids.length}
          total={rows.length}
          allSelected={selection.allSelected}
          onToggleAll={selection.toggleAll}
          onPublish={() => runBulk("publish")}
          onUnpublish={() => runBulk("unpublish")}
          onClear={selection.clear}
          busy={bulkBusy}
          noun="numerical solutions"
        />
      )}
      {!chapterId && rows.length > 0 && (
        <p className="text-xs text-[var(--color-text-muted)]">
          Choose a chapter above to publish or unpublish several numericals at once.
        </p>
      )}

      <NumericalsTable rows={rows} loading={loading} selection={chapterId ? selection : null} />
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
