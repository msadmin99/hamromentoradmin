"use client";

import { useParams } from "next/navigation";
import RequireCeePhysicsStaff from "@/components/ceephysics/RequireCeePhysicsStaff";
import CeePhysicsShell from "@/components/ceephysics/CeePhysicsShell";
import ExplanationBuilder from "@/components/ceephysics/ExplanationBuilder";

// Generic entry point for any Question, whether it belongs to a QBank
// Chapter or a PYQ ExamYear (ACS-04, 2026-12-06) -- same reasoning as
// the generic bulk-import page: one shared builder, linked from both
// the QBank chapter page and the PYQ exam-year page.
export default function CeePhysicsExplanationBuilderPage() {
  const { id } = useParams();
  return (
    <RequireCeePhysicsStaff>
      <CeePhysicsShell>
        <ExplanationBuilder questionId={id} />
      </CeePhysicsShell>
    </RequireCeePhysicsStaff>
  );
}
