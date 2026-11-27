import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <article className="abhaya-card rounded-2xl p-6 sm:p-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
            Terms &amp; Safety Disclaimers
          </h1>

          <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
            1. Assistive Safety Platform
          </h2>
          <p className="text-sm text-[var(--color-forest-ink-muted)]">
            ABHAYA is an assistive safety tool and does not replace official emergency services. In
            any life-threatening situation in India, dial <strong>112</strong> immediately.
          </p>

          <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
            2. Acoustic &amp; Safe-Route Limitations
          </h2>
          <p className="text-sm text-[var(--color-forest-ink-muted)]">
            On-device acoustic detection is subject to browser background restrictions, device
            hardware, and ambient noise; automatic triggers are not guaranteed. Safe-route risk
            scores reflect available community/verified reports and do not guarantee physical safety.
          </p>

          <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
            3. Legal Information Disclaimer
          </h2>
          <p className="text-sm text-[var(--color-forest-ink-muted)]">
            Responses from the Legal &amp; Safety RAG Assistant are informational summaries grounded
            in cited public statutes and do not constitute formal legal representation.
          </p>

          <div className="pt-2">
            <Link
              href="/"
              className="text-sm font-semibold text-[var(--color-walnut-brown)] underline"
            >
              Back to ABHAYA Home
            </Link>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
