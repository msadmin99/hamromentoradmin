// QB-083-090/CP-QB03A §8 (admin-Android preview parity): the exact
// same Master Plan v1.0 academic palette as mobile/src/theme.ts's
// `academicColors` export, hand-synced on purpose -- this is what lets
// a faculty author trust that what they see in the Explanation Builder
// / Review Queue preview is genuinely the same palette the real
// Android renderer uses for correct/incorrect/final-result styling,
// not just an approximation in the app's own unrelated brand-green/
// brand-red tokens. Scoped to this one file (MCQ preview components
// only) -- the rest of the DrGutka/CEE Physics admin panel's own
// branding and navigation are untouched.
export const academicColors = {
  primary: "#1D4ED8",
  correct: "#15803D",
  correctTint: "#ECFDF5",
  incorrect: "#DC2626",
  incorrectTint: "#fdecec",
  caution: "#D97706",
  text: "#1E293B",
  screenBackground: "#F8FAFC",
  cardBackground: "#FFFFFF",
  border: "#CBD5E1",
};
