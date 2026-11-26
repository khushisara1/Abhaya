"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError } from "@/services/api";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.push("/guardians");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">Sign in to ABHAYA</h1>
          <p className="mt-1 text-sm text-[var(--color-forest-ink-muted)]">
            Access your safety profile and trusted guardian network.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[var(--color-error)] bg-[#fdf3f2] px-4 py-3 text-sm text-[var(--color-error)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-medium text-[var(--color-forest-ink)]"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[var(--color-forest-ink)]"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-lg bg-[var(--color-sage-green)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[var(--color-forest-ink-muted)]">
            New to ABHAYA?{" "}
            <Link href="/register" className="font-semibold text-[var(--color-walnut-brown)] underline">
              Create an account
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
