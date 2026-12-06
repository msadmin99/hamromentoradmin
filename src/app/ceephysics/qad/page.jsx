"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

// v2.1 §6: QAD is one common Physics library -- no Complete Physics/
// Crash Course division here, ever. Both valid packages grant
// identical access (see billing/payment_service.py's own docstring).
function SetForm({ chapters, onCreated }) {
  const [chapterId, setChapterId] = useState("");
  const [title, setTitle] = useState("");
  const [youtubeId, setYoutubeId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/qad/sets/", { chapter: chapterId, title, youtube_video_id: youtubeId, is_active: true });
      setTitle(""); setYoutubeId("");
      onCreated();
    } catch (err) {
      setError(err.message || "Couldn't create the set.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="hm-card flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">New QAD set</p>
      <select required value={chapterId} onChange={(e) => setChapterId(e.target.value)} className="hm-input">
        <option value="">Select a QBank chapter...</option>
        {chapters.map((c) => <option key={c.id} value={c.id}>{c.subject_name} — {c.name}</option>)}
      </select>
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Set title" className="hm-input" />
      <input required value={youtubeId} onChange={(e) => setYoutubeId(e.target.value)} placeholder="YouTube video ID (not the full URL)" className="hm-input" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button type="submit" disabled={submitting} className="hm-btn-primary self-start text-xs">Create set</button>
    </form>
  );
}

function QuestionPicker({ chapterId, onAdd }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);

  async function runSearch(e) {
    e.preventDefault();
    const data = await ceephysicsApi.get(`/admin/qbank/questions/?chapter=${chapterId}&search=${encodeURIComponent(search)}`);
    setResults(data);
  }

  return (
    <div className="flex flex-col gap-2">
      <form onSubmit={runSearch} className="flex gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this chapter's questions" className="hm-input flex-1" />
        <button type="submit" className="hm-btn-outline text-xs">Search</button>
      </form>
      {results.map((q) => (
        <div key={q.id} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs">
          <span className="text-[var(--color-text)]">{q.text}</span>
          <button onClick={() => onAdd(q.id)} className="font-semibold text-brand-blue">Add</button>
        </div>
      ))}
    </div>
  );
}

function SetCard({ set, onChanged }) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  function loadDetail() {
    ceephysicsApi.get(`/admin/qad/sets/${set.id}/`).then(setDetail);
  }

  function toggle() {
    setExpanded((v) => !v);
    if (!detail) loadDetail();
  }

  async function addQuestion(questionId) {
    setError("");
    try {
      const updated = await ceephysicsApi.post(`/admin/qad/sets/${set.id}/questions/`, { question_id: questionId });
      setDetail(updated);
      onChanged();
    } catch (err) {
      setError(err.message || "Couldn't add this question.");
    }
  }

  async function removeQuestion(membershipId) {
    await ceephysicsApi.del(`/admin/qad/sets/${set.id}/questions/${membershipId}/`);
    loadDetail();
    onChanged();
  }

  async function move(index, direction) {
    const ids = detail.questions.map((q) => q.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const updated = await ceephysicsApi.post(`/admin/qad/sets/${set.id}/reorder/`, { membership_ids: ids });
    setDetail(updated);
  }

  async function toggleFreePreview() {
    await ceephysicsApi.patch(`/admin/qad/sets/${set.id}/`, { is_free_preview: !set.is_free_preview });
    onChanged();
  }

  return (
    <div className="hm-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {set.is_free_preview && <span className="mr-2 rounded-full bg-brand-blue/10 px-2 py-0.5 text-[9px] font-bold uppercase text-brand-blue">Free sample</span>}
            {set.title}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">{set.subject_name} — {set.chapter_name} · {set.question_count} question(s)</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={toggleFreePreview} className="hm-btn-outline text-xs">{set.is_free_preview ? "Unmark sample" : "Mark free sample"}</button>
          <button onClick={toggle} className="hm-btn-outline text-xs">{expanded ? "Close" : "Manage questions"}</button>
        </div>
      </div>
      {expanded && detail && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[var(--color-border)] pt-3">
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <Link
            href={`/ceephysics/bulk-import?destination=qad&container_id=${set.id}&label=${encodeURIComponent(set.title)}`}
            className="hm-btn-outline self-start text-xs"
          >
            Bulk upload MCQs
          </Link>
          {detail.questions.map((q, i) => (
            <div key={q.id} className="flex items-center justify-between rounded-lg bg-[var(--color-surface-muted)] px-3 py-2 text-xs">
              <span className="text-[var(--color-text)]">{i + 1}. {q.question_text}</span>
              <div className="flex gap-2">
                <button onClick={() => move(i, -1)} className="text-[var(--color-text-muted)]">↑</button>
                <button onClick={() => move(i, 1)} className="text-[var(--color-text-muted)]">↓</button>
                <button onClick={() => removeQuestion(q.id)} className="font-semibold text-brand-red">Remove</button>
              </div>
            </div>
          ))}
          <QuestionPicker chapterId={set.chapter} onAdd={addQuestion} />
        </div>
      )}
    </div>
  );
}

function QadContent() {
  const [sets, setSets] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    Promise.all([ceephysicsApi.get("/admin/qad/sets/"), ceephysicsApi.get("/admin/qbank/chapters/")])
      .then(([s, c]) => { setSets(s); setChapters(c); })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-lg font-bold text-[var(--color-text)]">QAD Sets</h1>
      {!loading && <SetForm chapters={chapters} onCreated={load} />}
      {loading ? (
        <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
      ) : sets.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">No QAD sets yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {sets.map((s) => <SetCard key={s.id} set={s} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}

export default function CeePhysicsQadPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <QadContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
