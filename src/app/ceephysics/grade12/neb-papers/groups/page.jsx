"use client";

/* Repetition groups (G12-PASTQ, owner's Issue A).
 *
 * Linking appearances to one learning record already proves *exact*
 * repetition. It cannot express the case the owner raised: 2078 asks
 * for the moment of inertia of a rod, 2080 of a ring, 2082 for
 * rotational KE using moment of inertia. Three different questions,
 * one concept — and a student preparing for the exam needs that.
 *
 * The rule this page enforces in its interface, not just its docs:
 * the system never decides that two questions are related. There is no
 * "group these automatically" button, the kind has no preselected
 * value, and where the admin can propose a kind from the linked
 * content it is shown as a suggestion the person must accept or
 * override. Content type alone does not establish a relationship.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

const KINDS = [
  { value: "exact", label: "Exact", definition: "Same question, even if formatting differs." },
  { value: "concept", label: "Concept", definition: "Different questions testing the same underlying physics concept." },
  {
    value: "numerical_pattern",
    label: "Numerical pattern",
    definition: "Same numerical method or problem structure, with changed values or context.",
  },
  {
    value: "derivation",
    label: "Derivation",
    definition: "Same derivation or derivation method asked in different forms.",
  },
];

function KindGuide() {
  return (
    <div className="hm-card p-4">
      <p className="text-sm font-semibold text-[var(--color-text)]">How to choose a kind</p>
      <dl className="mt-2 space-y-1 text-xs text-[var(--color-text-muted)]">
        {KINDS.map((kind) => (
          <div key={kind.value}>
            <dt className="inline font-medium text-[var(--color-text)]">{kind.label}: </dt>
            <dd className="inline">{kind.definition}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
        A question may belong to more than one group. Sharing a chapter, a topic or a content type is never on its
        own a reason to group two questions together.
      </p>
    </div>
  );
}

function GroupsPage() {
  const [groups, setGroups] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [form, setForm] = useState({ chapter_id: "", name: "", kind: "", notes: "" });
  const [adding, setAdding] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    Promise.all([
      ceephysicsApi.get("/admin/grade12/neb/groups/"),
      ceephysicsApi.get("/admin/grade12/past-questions/"),
    ])
      .then(([groupRows, questionRows]) => {
        setGroups(groupRows);
        const rows = Array.isArray(questionRows) ? questionRows : questionRows.results || [];
        setQuestions(rows);
        const seen = new Map();
        rows.forEach((q) => {
          if (q.chapter && !seen.has(q.chapter)) seen.set(q.chapter, q.chapter_name || `Chapter ${q.chapter}`);
        });
        setChapters([...seen].map(([id, name]) => ({ id, name })));
      })
      .catch((err) => setError(err.message || "Couldn't load repetition groups."));
  }, []);

  useEffect(load, [load]);

  async function createGroup(event) {
    event.preventDefault();
    if (!form.kind) {
      setError("Choose how these questions are related — the system will not decide this for you.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post("/admin/grade12/neb/groups/", form);
      setForm({ chapter_id: "", name: "", kind: "", notes: "" });
      load();
    } catch (err) {
      setError(err.message || "Couldn't create this group.");
    } finally {
      setBusy(false);
    }
  }

  async function addMember(group) {
    const questionId = adding[group.id];
    if (!questionId) return;
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.post(`/admin/grade12/neb/groups/${group.id}/members/`, {
        past_question_id: Number(questionId),
      });
      setAdding((previous) => ({ ...previous, [group.id]: "" }));
      load();
    } catch (err) {
      setError(err.message || "Couldn't add that question to the group.");
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(group, pastQuestionId) {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.del(
        `/admin/grade12/neb/groups/${group.id}/members/?past_question_id=${pastQuestionId}`,
      );
      load();
    } catch (err) {
      setError(err.message || "Couldn't remove that question.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteGroup(group) {
    setBusy(true);
    setError("");
    try {
      await ceephysicsApi.del(`/admin/grade12/neb/groups/${group.id}/`);
      load();
    } catch (err) {
      setError(err.message || "Couldn't delete this group.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-text)]">Repetition groups</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            Which past questions are related, and how. Always a faculty judgement.
          </p>
        </div>
        <Link href="/ceephysics/grade12/neb-papers" className="hm-btn-outline text-xs">Back to papers</Link>
      </div>

      <KindGuide />

      {error ? <p className="text-sm text-brand-red">{error}</p> : null}

      <form onSubmit={createGroup} className="hm-card space-y-3 p-4">
        <p className="text-sm font-semibold text-[var(--color-text)]">New group</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs">
            Chapter
            <select className="hm-input mt-1" required value={form.chapter_id}
              onChange={(e) => setForm({ ...form, chapter_id: e.target.value })}>
              <option value="">Choose a chapter</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-xs">
            Name
            <input className="hm-input mt-1" required value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Moment of inertia of a uniform rod" />
          </label>
          <label className="text-xs">
            How are they related?
            <select className="hm-input mt-1" required value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="">Choose — no default</option>
              {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
          </label>
          <label className="text-xs sm:col-span-3">
            Why these belong together
            <input className="hm-input mt-1" value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="All three test the parallel-axis theorem applied to a rigid body." />
          </label>
        </div>
        <button type="submit" className="hm-btn" disabled={busy}>
          {busy ? "Saving..." : "Create group"}
        </button>
      </form>

      <div className="space-y-3">
        {groups === null ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading...</p>
        ) : groups.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            No groups yet. Exact repetition is detected from the content links on its own; groups are for the cases
            that only a person can see.
          </p>
        ) : (
          groups.map((group) => {
            const chapterQuestions = questions.filter(
              (q) => String(q.chapter) === String(group.chapter_id)
                && !group.members.some((m) => m.past_question_id === q.id),
            );
            return (
              <div key={group.id} className="hm-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      {group.name}
                      <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {group.kind}
                      </span>
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {group.member_count} question{group.member_count === 1 ? "" : "s"}
                      {group.notes ? ` · ${group.notes}` : ""}
                    </p>
                  </div>
                  <button type="button" className="text-xs text-brand-red" disabled={busy}
                    onClick={() => deleteGroup(group)}>
                    Delete group
                  </button>
                </div>

                <ul className="mt-2 space-y-1 text-xs">
                  {group.members.map((member) => (
                    <li key={member.membership_id} className="flex items-center justify-between gap-2">
                      <span>
                        NEB {member.neb_year}
                        {member.question_number ? ` · Q${member.question_number}` : ""}
                        {member.suggested_kind && member.suggested_kind !== group.kind ? (
                          <span className="ml-2 text-[10px] text-[var(--color-text-muted)]">
                            (suggested {member.suggested_kind}, overridden)
                          </span>
                        ) : null}
                      </span>
                      <button type="button" className="text-[11px] text-brand-red" disabled={busy}
                        onClick={() => removeMember(group, member.past_question_id)}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className="text-xs">
                    Add a question from this chapter
                    <select
                      className="hm-input mt-1" value={adding[group.id] || ""}
                      onChange={(e) => setAdding((p) => ({ ...p, [group.id]: e.target.value }))}
                    >
                      <option value="">Choose a past question</option>
                      {chapterQuestions.map((q) => (
                        <option key={q.id} value={q.id}>
                          NEB {q.neb_year}
                          {q.question_number ? ` Q${q.question_number}` : ""} — {(q.question_text || "").slice(0, 60)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="hm-btn-outline text-xs" disabled={busy || !adding[group.id]}
                    onClick={() => addMember(group)}>
                    Confirm grouping
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <GroupsPage />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
