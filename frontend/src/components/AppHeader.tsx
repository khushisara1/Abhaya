"use client";

import Link from "next/link";
import { useAuth } from "@/features/auth/AuthContext";

export function AppHeader() {
  const { user, isLoading, logout } = useAuth();

  return (
    <header className="border-b border-[var(--color-stone-border)] bg-[var(--color-white)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-sage-green)] text-sm font-bold text-[var(--color-forest-ink)]"
            aria-hidden="true"
          >
            A
          </span>
          <div>
            <p className="text-base font-bold tracking-tight text-[var(--color-forest-ink)]">
              ABHAYA
            </p>
            <p className="text-xs font-medium text-[var(--color-forest-ink-muted)]">
              by SurakshaAI
            </p>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/sos"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold text-[var(--color-emergency)] hover:bg-[#fdf3f2]"
          >
            SOS
          </Link>
          <Link
            href="/acoustic"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-forest-ink)] hover:bg-[var(--color-sage-tint)]"
          >
            Acoustic AI
          </Link>
          <Link
            href="/safe-map"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-forest-ink)] hover:bg-[var(--color-sage-tint)]"
          >
            Safe Map
          </Link>
          <Link
            href="/chatbot"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-forest-ink)] hover:bg-[var(--color-sage-tint)]"
          >
            Legal AI
          </Link>
          <Link
            href="/guardian-dashboard"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-forest-ink)] hover:bg-[var(--color-sage-tint)]"
          >
            Live Alerts
          </Link>
          <Link
            href="/guardians"
            className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-forest-ink)] hover:bg-[var(--color-sage-tint)]"
          >
            Guardians
          </Link>
          {(user?.role === "admin" || user?.role === "authority") && (
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-walnut-brown)] hover:bg-[var(--color-sage-tint)]"
            >
              Admin
            </Link>
          )}

          {isLoading ? (
            <span className="abhaya-skeleton h-9 w-24" aria-label="Checking session" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-[var(--color-sage-tint)] px-3 py-1 text-xs font-semibold text-[var(--color-forest-ink)] sm:inline-block">
                {user.full_name}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] px-3 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-amber-glow)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:opacity-90"
              >
                Get started
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
