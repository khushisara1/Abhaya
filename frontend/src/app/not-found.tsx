import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-xl flex-1 px-4 py-16">
        <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-walnut-brown)]">
            404 — Page Not Found
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[var(--color-forest-ink)]">
            We couldn&apos;t find that page.
          </h1>
          <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
            Return to the ABHAYA home page or open Live SOS directly if you need immediate help.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
            >
              Go Home
            </Link>
            <Link
              href="/sos"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-emergency)] px-5 py-2 text-sm font-bold text-white"
            >
              Open Live SOS
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
