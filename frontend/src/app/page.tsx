import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";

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
            ABHAYA brings together live SOS tracking, trusted guardian alerts, on-device acoustic
            distress detection, safe-route risk mapping, and source-grounded legal guidance.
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
              href="/guardians"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-amber-glow)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:opacity-90"
            >
              Manage Guardians
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/sos"
              className="block rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-5 hover:border-[var(--color-walnut-brown)]"
            >
              <span className="inline-block rounded-full bg-[var(--color-sage-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
                Active
              </span>
              <h2 className="mt-2 text-base font-semibold text-[var(--color-forest-ink)]">
                Live SOS &amp; Guardians
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Trigger SOS with GPS + battery status, queue updates offline, and stream live to
                linked guardians.
              </p>
            </Link>

            <Link
              href="/acoustic"
              className="block rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-5 hover:border-[var(--color-walnut-brown)]"
            >
              <span className="inline-block rounded-full bg-[var(--color-sage-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
                Active
              </span>
              <h2 className="mt-2 text-base font-semibold text-[var(--color-forest-ink)]">
                On-Device Acoustic AI
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Opt-in Web Audio + TensorFlow.js distress detection with a cancellable pre-SOS
                countdown. Zero audio uploaded.
              </p>
            </Link>

            <Link
              href="/safe-map"
              className="block rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-5 hover:border-[var(--color-walnut-brown)]"
            >
              <span className="inline-block rounded-full bg-[var(--color-sage-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
                Active
              </span>
              <h2 className="mt-2 text-base font-semibold text-[var(--color-forest-ink)]">
                Unsafe Hotspot &amp; Safe-Route Map
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Compare walking routes scored against anonymized PostGIS community risk reports.
              </p>
            </Link>

            <Link
              href="/chatbot"
              className="block rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-5 hover:border-[var(--color-walnut-brown)]"
            >
              <span className="inline-block rounded-full bg-[var(--color-sage-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
                Active
              </span>
              <h2 className="mt-2 text-base font-semibold text-[var(--color-forest-ink)]">
                Multilingual Legal RAG Chatbot
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Ask legal &amp; safety questions in English or Hindi grounded in verified Indian
                statutes and helplines.
              </p>
            </Link>

            <Link
              href="/guardian-dashboard"
              className="block rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-5 hover:border-[var(--color-walnut-brown)]"
            >
              <span className="inline-block rounded-full bg-[var(--color-sage-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
                Active
              </span>
              <h2 className="mt-2 text-base font-semibold text-[var(--color-forest-ink)]">
                Guardian Live Dashboard
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Monitor active SOS alerts, live WebSocket coordinates, and battery level for people
                you protect.
              </p>
            </Link>

            <Link
              href="/guardians"
              className="block rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-5 hover:border-[var(--color-walnut-brown)]"
            >
              <span className="inline-block rounded-full bg-[var(--color-sage-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
                Active
              </span>
              <h2 className="mt-2 text-base font-semibold text-[var(--color-forest-ink)]">
                Trusted Guardian Network
              </h2>
              <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                Invite trusted contacts, accept invitations, and control live-location permissions.
              </p>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-sand-divider)] bg-[var(--color-white)] py-4 text-center text-xs text-[var(--color-forest-ink-muted)]">
        <span>SurakshaAI — ABHAYA Platform</span>
        <span className="mx-2">•</span>
        <Link href="/privacy" className="underline hover:text-[var(--color-forest-ink)]">
          Privacy Policy
        </Link>
        <span className="mx-2">•</span>
        <Link href="/terms" className="underline hover:text-[var(--color-forest-ink)]">
          Terms &amp; Disclaimers
        </Link>
      </footer>
    </div>
  );
}
