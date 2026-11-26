import { Skeleton } from "@/components/ui/Skeleton";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--color-stone-border)] bg-[var(--color-white)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-sage-green)] text-sm font-bold text-[var(--color-forest-ink)]"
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
          </div>
          <span className="rounded-full bg-[var(--color-sage-tint)] px-3 py-1 text-xs font-semibold text-[var(--color-forest-ink)]">
            Phase 1 Shell
          </span>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-walnut-brown)]">
            AI-Powered Safety &amp; Threat Intelligence
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-forest-ink)] sm:text-3xl">
            Safety Shouldn&apos;t Require Unlocking Your Phone.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--color-forest-ink-muted)] sm:text-base">
            ABHAYA is initialized with the SurakshaAI design system, WCAG 2.2 AA accessibility
            baseline, and Progressive Web App shell. Core safety modules will be enabled across
            upcoming development phases.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
              <h2 className="text-base font-semibold text-[var(--color-forest-ink)]">
                Live SOS &amp; Guardians
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Scheduled for Phase 3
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
        SurakshaAI — ABHAYA Foundation Shell
      </footer>
    </div>
  );
}
