"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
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
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main
        id="main-content"
        className="flex flex-1 flex-col items-center justify-center px-4 py-12"
        style={{ background: "linear-gradient(170deg, var(--color-warm-cream) 60%, var(--color-sage-tint))" }}
      >
        <div className="w-full max-w-sm">
          {/* Logo mark */}
          <div className="mb-6 flex flex-col items-center gap-2">
            <span
              className="inline-flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-extrabold text-white"
              style={{
                background: "linear-gradient(135deg, var(--color-sage-green) 0%, var(--color-sage-green-dark) 100%)",
                boxShadow: "var(--shadow-md)",
              }}
              aria-hidden="true"
            >
              A
            </span>
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--color-forest-ink-muted)" }}>
              ABHAYA · PERSONAL SAFETY
            </span>
          </div>

          <section
            className="rounded-2xl p-7 sm:p-8"
            style={{ background: "var(--color-white)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--color-stone-border)" }}
          >
            <h1 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--color-forest-ink)" }}>
              Sign in to ABHAYA
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: "var(--color-forest-ink-muted)" }}>
              Access your safety profile and trusted guardian network.
            </p>

            {error && (
              <div role="alert" className="alert-error mt-4">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--color-forest-ink)" }}>
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                  style={{ border: "1px solid var(--color-stone-border)" }}
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--color-forest-ink)" }}>
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                  style={{ border: "1px solid var(--color-stone-border)" }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-full mt-2"
                style={{ fontSize: "0.9375rem", fontFamily: "var(--font-heading)" }}
              >
                {submitting ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <p className="mt-5 text-center text-sm" style={{ color: "var(--color-forest-ink-muted)" }}>
              New to ABHAYA?{" "}
              <Link href="/register" className="font-semibold underline underline-offset-2" style={{ color: "var(--color-walnut-brown)" }}>
                Create an account
              </Link>
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
