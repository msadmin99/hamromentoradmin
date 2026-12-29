"use client";

import { useEffect, useState } from "react";
import { ceephysicsApi } from "@/lib/ceephysicsApi";

/**
 * Every Grade-XII chapter, labelled "Subject › Unit › Chapter" for a
 * SearchableSelect.
 *
 * G12-WP1A: lifted verbatim out of the Numerical builder page so the
 * three new academic editors reuse the same list rather than each
 * growing its own copy. The Grade-XII filter is the important part: a
 * chapter is Grade-XII because its *unit* is, not because the chapter
 * row says so, and getting that wrong would let staff move a Grade-XII
 * record under a Grade-XI chapter where no student screen would ever
 * show it again.
 *
 * CEE Physics only -- lives under components/ceephysics/ and is
 * imported by nothing outside src/app/ceephysics/.
 */
export default function useGradeXiiChapters() {
  const [chapters, setChapters] = useState([]);
  useEffect(() => {
    Promise.all([
      ceephysicsApi.get("/admin/content-units/"),
      ceephysicsApi.get("/admin/content-subjects/"),
      ceephysicsApi.get("/admin/content-chapters/"),
    ])
      .then(([units, subjects, allChapters]) => {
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
      })
      .catch(() => setChapters([]));
  }, []);
  return chapters;
}
