"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/features/auth/AuthContext";

const NAV_ITEMS = [
  { href: "/sos", label: "SOS", isEmergency: true },
  { href: "/acoustic", label: "Acoustic AI", isEmergency: false },
  { href: "/safe-map", label: "Safe Map", isEmergency: false },
  { href: "/chatbot", label: "Legal AI", isEmergency: false },
  { href: "/guardian-dashboard", label: "Live Alerts", isEmergency: false },
  { href: "/guardians", label: "Guardians", isEmergency: false },
];

export function AppHeader() {
  const { user, isLoading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = user?.role === "admin" || user?.role === "authority";

  return (
    <header className="border-b border-[var(--color-stone-border)] bg-[var(--color-white)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6 md:py-4">
        <Link href="/" className="flex shrink-0 items-center gap-3">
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

        {/* Desktop Navigation (md and above) */}
        <nav aria-label="Main navigation" className="hidden md:flex md:items-center md:gap-2 lg:gap-3">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                item.isEmergency
                  ? "inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold text-[var(--color-emergency)] hover:bg-[#fdf3f2]"
                  : "inline-flex min-h-[44px] items-center rounded-lg px-2.5 py-2 text-sm font-medium text-[var(--color-forest-ink)] hover:bg-[var(--color-sage-tint)] lg:px-3"
              }
            >
              {item.label}
            </Link>
          ))}
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 py-2 text-sm font-medium text-[var(--color-walnut-brown)] hover:bg-[var(--color-sage-tint)] lg:px-3"
            >
              Admin
            </Link>
          )}

          {isLoading ? (
            <span className="abhaya-skeleton h-9 w-24" aria-label="Checking session" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-[var(--color-sage-tint)] px-3 py-1 text-xs font-semibold text-[var(--color-forest-ink)] lg:inline-block">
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

        {/* Mobile Quick SOS + Hamburger Toggle (< md) */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/sos"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-emergency)] px-3 py-2 text-xs font-bold text-white"
          >
            SOS
          </Link>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] text-[var(--color-forest-ink)]"
          >
            {mobileOpen ? (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="border-t border-[var(--color-sand-divider)] bg-[var(--color-white)] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={
                  item.isEmergency
                    ? "flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold text-[var(--color-emergency)] hover:bg-[#fdf3f2]"
                    : "flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-forest-ink)] hover:bg-[var(--color-sage-tint)]"
                }
              >
                {item.label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-walnut-brown)] hover:bg-[var(--color-sage-tint)]"
              >
                Admin
              </Link>
            )}
          </div>

          <div className="mt-3 border-t border-[var(--color-sand-divider)] pt-3">
            {isLoading ? (
              <span className="abhaya-skeleton block h-10 w-full" aria-label="Checking session" />
            ) : user ? (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate rounded-full bg-[var(--color-sage-tint)] px-3 py-1 text-xs font-semibold text-[var(--color-forest-ink)]">
                  {user.full_name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="min-h-[44px] shrink-0 rounded-lg border border-[var(--color-stone-border)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--color-amber-glow)] px-3 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
                >
                  Get started
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
