"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCeePhysicsAuth } from "@/lib/ceephysics-auth-context";

export default function CeePhysicsLoginPage() {
  const { login } = useCeePhysicsAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username, password);
      router.push("/ceephysics");
    } catch (err) {
      setError(err.message || "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm hm-card p-8">
        <div className="flex flex-col items-center gap-2">
          <Image src="/ceephysics/logo.png" alt="" width={48} height={48} className="rounded-full" />
          <h1 className="text-lg font-extrabold text-[var(--color-text)]">CEE Physics Admin</h1>
          <p className="text-center text-xs text-[var(--color-text-muted)]">
            Separate account from DrGutka and CEE Prep -- CEE Physics&apos;s own staff credentials.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Username</label>
            <input required value={username} onChange={(e) => setUsername(e.target.value)} className="hm-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Password</label>
            <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="hm-input" />
          </div>

          {error && <p className="rounded-lg bg-brand-red-light px-3 py-2 text-xs font-medium text-brand-red">{error}</p>}

          <button type="submit" disabled={submitting} className="hm-btn-primary mt-2">
            {submitting ? "Logging in..." : "Log in"}
          </button>
        </form>

        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional full reload, not a Link: keeps DrGutka's, CEE Prep's and CEE Physics's independent auth contexts from ever bleeding into each other client-side */}
        <a href="/" className="mt-5 block text-center text-xs font-semibold text-[var(--color-text-muted)]">
          ← Back to DrGutka Admin
        </a>
      </div>
    </div>
  );
}
