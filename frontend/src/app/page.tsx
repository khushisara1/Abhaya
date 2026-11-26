import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Skeleton } from "@/components/ui/Skeleton";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-walnut-brown)]">
            AI-Powered Safety &amp; Threat Intelligence
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-forest-ink)] sm:text-3xl">
            Safety Shouldn&apos;t Require Unlocking Your Phone.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--color-forest-ink-muted)] sm:text-base">
            ABHAYA now supports account registration, secure sessions, and trusted guardian
            linking. Core SOS tracking, acoustic detection, safe routing, and legal guidance will
            be enabled in upcoming phases.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/sos"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-emergency)] px-5 py-2 text-sm font-bold text-white hover:opacity-95"
            >
              Open Live SOS
            </Link>
            <Link
              href="/guardian-dashboard"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:opacity-90"
            >
              Guardian Dashboard
            </Link>
            <Link
              href="/acoustic"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-stone-border)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
            >
              Acoustic AI
            </Link>
            <Link
              href="/safe-map"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-stone-border)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
            >
              Safe-Route Map
            </Link>
            <Link
              href="/chatbot"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-stone-border)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
            >
              Legal RAG Chatbot
            </Link>
            <Link
              href="/guardians"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-amber-glow)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:opacity-90"
            >
              Manage Trusted Guardians
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
              <h2 className="text-base font-semibold text-[var(--color-forest-ink)]">
                Live SOS &amp; Guardians
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Guardian linking active • SOS tracking in Phase 3
              </p>
              <div className="mt-3 space-y-2" aria-hidden="true">
                <Skeleton className="h-3 w-3/4" label="Module placeholder" />
                <Skeleton className="h-3 w-1/2" label="Module placeholder" />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
              <h2 className="text-base font-semibold text-[var(--color-forest-ink)]">
                On-Device Acoustic AI
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Scheduled for Phase 4
              </p>
              <div className="mt-3 space-y-2" aria-hidden="true">
                <Skeleton className="h-3 w-2/3" label="Module placeholder" />
                <Skeleton className="h-3 w-1/2" label="Module placeholder" />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
              <h2 className="text-base font-semibold text-[var(--color-forest-ink)]">
                Safe-Route &amp; Legal RAG
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Scheduled for Phases 5–6
              </p>
              <div className="mt-3 space-y-2" aria-hidden="true">
                <Skeleton className="h-3 w-4/5" label="Module placeholder" />
                <Skeleton className="h-3 w-1/2" label="Module placeholder" />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-sand-divider)] bg-[var(--color-white)] py-4 text-center text-xs text-[var(--color-forest-ink-muted)]">
        SurakshaAI — ABHAYA Phase 2
      </footer>
    </div>
  );
}
