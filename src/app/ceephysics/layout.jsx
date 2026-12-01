import { CeePhysicsAuthProvider } from "@/lib/ceephysics-auth-context";

// Scoped to the /ceephysics route segment only -- the root app/layout.js's
// DrGutka AuthProvider is untouched and still wraps every other page.
export default function CeePhysicsLayout({ children }) {
  return <CeePhysicsAuthProvider>{children}</CeePhysicsAuthProvider>;
}
