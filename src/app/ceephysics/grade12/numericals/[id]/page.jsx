"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import { ceephysicsApi, ceephysicsUploadFields } from "@/lib/ceephysicsApi";
import { extractYoutubeVideoId } from "@/lib/youtubeVideoId";
import MixedMathText from "@/components/ceephysics/MixedMathText";
import OriginBadge from "@/components/ceephysics/OriginBadge";
import ExplanationPreview from "@/components/ceephysics/ExplanationPreview";
import SearchableSelect from "@/components/ceephysics/SearchableSelect";
import { sanitizeSvg } from "@/lib/contentBlocks";

// G12-CP04 (section C): the six-tab Numerical Solution Builder. Written
// Solution reuses the exact same content-block JSON schema/editor
// convention as QBank's Explanation Builder (raw JSON here, same as
// the Past Questions builder) -- never a second, incompatible format.

const TABS = [
  { key: "question", label: "Question" },
  { key: "video", label: "Video" },
  { key: "solution", label: "Written Solution" },
  { key: "pdf", label: "PDF Notes" },
  { key: "classification", label: "Classification" },
  { key: "review", label: "Review" },
];

const DIFFICULTY_OPTIONS = ["basic", "standard", "advanced"];

function QuestionTab({ numerical, onSave }) {
  const [title, setTitle] = useState(numerical.title);
  const [questionText, setQuestionText] = useState(numerical.question_text);
  const [diagramSvg, setDiagramSvg] = useState(numerical.diagram_svg || "");
  const [finalAnswer, setFinalAnswer] = useState(numerical.final_answer || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await onSave({ title, question_text: questionText, diagram_svg: diagramSvg, final_answer: finalAnswer });
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="hm-input" />
      <textarea
        value={questionText} onChange={(e) => setQuestionText(e.target.value)}
        placeholder="Question statement -- wrap math in $...$ (or $$...$$ for display), e.g. A ball of mass $m = 2\text{kg}$..."
        rows={5} className="hm-input"
      />
      {questionText && (
        <div className="hm-card flex flex-col gap-1 p-3 text-xs">
          <span className="font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Preview (how students will see it)</span>
          <MixedMathText html={questionText} className="block text-sm text-[var(--color-text)]" />
        </div>
      )}
      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Diagram (inline SVG, optional)</label>
        <textarea value={diagramSvg} onChange={(e) => setDiagramSvg(e.target.value)} rows={4} className="hm-input font-mono text-xs" />
      </div>
      {diagramSvg && (
        <div className="hm-card flex flex-col gap-1 p-3 text-xs">
          <span className="font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Diagram preview</span>
          <MixedMathText as="div" html={sanitizeSvg(diagramSvg)} className="flex justify-center [&_svg]:h-auto [&_svg]:max-w-full [&_svg]:max-h-80 [&_svg]:w-auto" />
        </div>
      )}
      <input value={finalAnswer} onChange={(e) => setFinalAnswer(e.target.value)} placeholder="Final answer" className="hm-input" />
      {finalAnswer && (
        <div className="hm-card flex flex-col gap-1 p-3 text-xs">
          <span className="font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Preview</span>
          <MixedMathText html={finalAnswer} className="block text-sm font-semibold text-brand-green" />
        </div>
      )}
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>
    </div>
  );
}

function VideoTab({ numerical, onSave }) {
  const [youtubeVideoId, setYoutubeVideoId] = useState(numerical.youtube_video_id || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await onSave({ youtube_video_id: extractYoutubeVideoId(youtubeVideoId) });
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[var(--color-text-muted)]">
        Free video walkthrough -- always free regardless of entitlement, same bare-ID convention as
        a Lecture&apos;s YouTube video.
      </p>
      <input value={youtubeVideoId} onChange={(e) => setYoutubeVideoId(e.target.value)} placeholder="YouTube video ID or full URL" className="hm-input" />
      {youtubeVideoId && (
        <a href={`https://www.youtube.com/watch?v=${youtubeVideoId}`} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-blue underline">
          Preview on YouTube →
        </a>
      )}
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>
    </div>
  );
}

function SolutionTab({ numerical, onSave }) {
  const [blocksText, setBlocksText] = useState(JSON.stringify(numerical.written_solution_blocks || [], null, 2));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Live preview of pasted JSON (e.g. from an AI tool) before saving --
  // parsed on every keystroke but only re-rendered when it's actually
  // valid, so an in-progress paste never flashes an error.
  const previewBlocks = useMemo(() => {
    try {
      const parsed = JSON.parse(blocksText);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }, [blocksText]);

  async function save() {
    setSaving(true);
    setError("");
    let blocks;
    try {
      blocks = JSON.parse(blocksText);
    } catch {
      setError("Must be valid JSON.");
      setSaving(false);
      return;
    }
    try {
      await onSave({ written_solution_blocks: blocks });
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[var(--color-text-muted)]">
        Same content-block schema as QBank&apos;s explanation_blocks (core_concept, derivation,
        step_calculation, numerical_substitution, final_result, etc.) -- rendered on mobile with the
        existing MathText/ContentBlockRenderer, never a separate format. Each block needs a stable
        string &quot;id&quot;, a known &quot;type&quot;, and an integer &quot;order&quot;.
      </p>
      <textarea value={blocksText} onChange={(e) => setBlocksText(e.target.value)} rows={14} className="hm-input font-mono text-xs" />
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>
      {previewBlocks ? (
        <ExplanationPreview blocks={previewBlocks} title="Student preview" />
      ) : blocksText.trim() ? (
        <p className="text-xs text-brand-red">Not valid JSON yet -- preview will appear once it parses.</p>
      ) : null}
    </div>
  );
}

function PdfTab({ numericalId, numerical, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [error, setError] = useState("");

  async function upload(file) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await ceephysicsUploadFields(`/admin/grade12/numericals/${numericalId}/solution-pdf/`, "POST", { file });
      onChanged();
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function preview() {
    const data = await ceephysicsApi.get(`/admin/grade12/numericals/${numericalId}/solution-pdf/`);
    setPreviewUrl(data.url);
  }

  async function remove() {
    if (!confirm("Remove the solution PDF?")) return;
    setBusy(true);
    try {
      await ceephysicsApi.del(`/admin/grade12/numericals/${numericalId}/solution-pdf/`);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[var(--color-text-muted)]">
        Optional protected PDF (e.g. a full handwritten solution) -- private storage, never a public
        URL, same discipline as Lecture notes.
      </p>
      {numerical.has_solution_pdf ? (
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full bg-brand-green-light px-2.5 py-1 font-bold text-brand-green">PDF uploaded</span>
          {previewUrl ? (
            <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-blue underline">Open</a>
          ) : (
            <button onClick={preview} className="font-semibold text-brand-blue">Preview</button>
          )}
          <button onClick={remove} disabled={busy} className="font-semibold text-brand-red">Remove</button>
        </div>
      ) : (
        <p className="text-xs text-[var(--color-text-muted)]">No PDF uploaded yet.</p>
      )}
      <label className="hm-btn-outline self-start text-xs">
        {numerical.has_solution_pdf ? "Replace PDF" : "Upload PDF"}
        <input type="file" accept="application/pdf" disabled={busy} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}

function ClassificationTab({ numerical, chapters, onSave }) {
  const [chapterId, setChapterId] = useState(String(numerical.chapter));
  const [difficulty, setDifficulty] = useState(numerical.difficulty);
  const [marks, setMarks] = useState(numerical.marks ?? "");
  const [nebYear, setNebYear] = useState(numerical.neb_year || "");
  const [isFreePreview, setIsFreePreview] = useState(numerical.is_free_preview);
  const [topic, setTopic] = useState(numerical.topic ?? "");
  const [subtopic, setSubtopic] = useState(numerical.subtopic ?? "");
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // 2026-12-20 (owner-reported): a chapter can hold 50-100 numericals
  // with no way to find one topic's subset -- same optional Chapter ->
  // Topic -> Subtopic tagging already used by qbank.Question, same
  // cascading-select pattern as its Classification tab.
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
    setTopic(""); // a topic from the old chapter is never valid under a new one
    setSubtopic("");
  }

  function changeTopic(value) {
    setTopic(value);
    setSubtopic(""); // a subtopic from the old topic is never valid under a new one
  }

  const topicOptions = useMemo(() => topics.map((t) => ({ id: t.id, label: t.name })), [topics]);
  const subtopicOptions = useMemo(() => subtopics.map((s) => ({ id: s.id, label: s.name })), [subtopics]);

  async function save() {
    setSaving(true);
    setError("");
    try {
      await onSave({
        chapter: Number(chapterId), difficulty, marks: marks === "" ? null : Number(marks),
        neb_year: nebYear, is_free_preview: isFreePreview,
        topic: topic || null, subtopic: subtopic || null,
      });
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Chapter (must stay Grade-XII)</label>
        <SearchableSelect value={chapterId} onChange={changeChapter} options={chapters} />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Topic (narrows this chapter&apos;s numericals)</span>
          <SearchableSelect value={topic} onChange={changeTopic} options={topicOptions} emptyOptionLabel="— No topic —" placeholder="— No topic —" />
        </label>
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Subtopic</span>
          <SearchableSelect
            value={subtopic}
            onChange={setSubtopic}
            options={subtopicOptions}
            emptyOptionLabel="— No subtopic —"
            placeholder={topic ? "— No subtopic —" : "Pick a topic first"}
            disabled={!topic}
          />
        </label>
      </div>
      {!topics.length && (
        <p className="text-xs italic text-[var(--color-text-muted)]">
          This chapter has no topics yet -- add some under Curriculum Management to classify its numericals.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="hm-input w-auto">
          {DIFFICULTY_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <input type="number" value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="Marks" className="hm-input w-24" />
        <input value={nebYear} onChange={(e) => setNebYear(e.target.value)} placeholder="NEB year (if from a past paper)" className="hm-input flex-1" />
      </div>
      <label className="flex items-center gap-2 text-xs text-[var(--color-text)]">
        <input type="checkbox" checked={isFreePreview} onChange={(e) => setIsFreePreview(e.target.checked)} />
        Free sample (written solution/PDF free without a Grade-XII subscription)
      </label>
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <button onClick={save} disabled={saving} className="hm-btn-primary self-start text-xs">{saving ? "Saving..." : "Save"}</button>
    </div>
  );
}

function ReviewTab({ numerical, onSave }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const checks = [
    { label: "Question statement", ok: !!numerical.question_text?.trim() },
    { label: "Final answer", ok: !!numerical.final_answer?.trim() },
    { label: "Written solution", ok: (numerical.written_solution_blocks || []).length > 0 },
  ];
  // 2026-12-21 (owner-reported, bulk-imported numericals couldn't be
  // published): video/solution PDF are explicitly a separate, later,
  // one-by-one manual step in the owner's own workflow -- added after
  // publishing, not before. Shown for visibility, never blocks Publish.
  const optionalChecks = [
    { label: "Free video or solution PDF", ok: !!numerical.youtube_video_id || numerical.has_solution_pdf },
  ];
  const readyToPublish = checks.every((c) => c.ok);

  async function setStatus(status) {
    setSaving(true);
    setError("");
    try {
      await onSave({ status });
    } catch (err) {
      setError(err.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-[var(--color-text)]">Status: {numerical.status}</p>
      <div className="flex flex-col gap-1">
        {checks.map((c) => (
          <p key={c.label} className={`text-xs ${c.ok ? "text-brand-green" : "text-[var(--color-text-muted)]"}`}>
            {c.ok ? "✓" : "—"} {c.label}
          </p>
        ))}
        {optionalChecks.map((c) => (
          <p key={c.label} className={`text-xs ${c.ok ? "text-brand-green" : "text-[var(--color-text-muted)]"}`}>
            {c.ok ? "✓" : "—"} {c.label} <span className="text-[var(--color-text-muted)]">(optional — can add after publishing)</span>
          </p>
        ))}
      </div>
      {!readyToPublish && (
        <p className="text-xs text-brand-red">Complete every item above before publishing.</p>
      )}
      {error && <p className="text-xs text-brand-red">{error}</p>}
      <div className="flex gap-2">
        {numerical.status !== "published" ? (
          <button onClick={() => setStatus("published")} disabled={saving || !readyToPublish} className="hm-btn-primary text-xs">
            Publish
          </button>
        ) : (
          <button onClick={() => setStatus("draft")} disabled={saving} className="hm-btn-outline text-xs">
            Unpublish (back to draft)
          </button>
        )}
        <a href={`/ceephysics/grade12/numericals`} className="hm-btn-outline text-xs">Back to library</a>
      </div>
    </div>
  );
}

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

function NumericalBuilderContent() {
  const { id } = useParams();
  const chapters = useGradeXiiChapters();
  const [numerical, setNumerical] = useState(null);
  const [tab, setTab] = useState("question");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    ceephysicsApi.get(`/admin/grade12/numericals/${id}/`).then(setNumerical).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  async function save(fields) {
    const updated = await ceephysicsApi.patch(`/admin/grade12/numericals/${id}/`, fields);
    setNumerical(updated);
  }

  if (error) return <p className="p-6 text-sm text-brand-red">{error}</p>;
  if (loading || !numerical) return <p className="p-6 text-sm text-[var(--color-text-muted)]">Loading...</p>;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <Link href="/ceephysics/grade12/numericals" className="text-xs font-semibold text-[var(--color-text-muted)]">← Back to Numerical Solutions</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-bold text-[var(--color-text)]">{numerical.title || "Untitled numerical"}</h1>
        {/* G12-5B: same badge as the list and the academic content
            manager, so provenance reads identically everywhere. */}
        <OriginBadge origin={numerical.content_origin} />
      </div>

      <div className="flex flex-wrap gap-1 overflow-x-auto rounded-xl bg-[var(--color-surface-muted)] p-1">
        {TABS.map((t) => (
          <button
            key={t.key} onClick={() => setTab(t.key)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${tab === t.key ? "bg-white text-brand-blue shadow-sm" : "text-[var(--color-text-muted)]"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="hm-card p-4">
        {tab === "question" && <QuestionTab numerical={numerical} onSave={save} />}
        {tab === "video" && <VideoTab numerical={numerical} onSave={save} />}
        {tab === "solution" && <SolutionTab numerical={numerical} onSave={save} />}
        {tab === "pdf" && <PdfTab numericalId={id} numerical={numerical} onChanged={load} />}
        {tab === "classification" && <ClassificationTab numerical={numerical} chapters={chapters} onSave={save} />}
        {tab === "review" && <ReviewTab numerical={numerical} onSave={save} />}
      </div>
    </div>
  );
}

export default function CeePhysicsGrade12NumericalBuilderPage() {
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <NumericalBuilderContent />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
