import { CeePrepAuthProvider } from "@/lib/ceeprep-auth-context";

// Scoped to the /ceeprep route segment only -- the root app/layout.js's
// DrGutka AuthProvider is untouched and still wraps every other page.
export default function CeePrepLayout({ children }) {
  return <CeePrepAuthProvider>{children}</CeePrepAuthProvider>;
}
