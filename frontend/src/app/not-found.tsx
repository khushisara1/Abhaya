import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-xl flex-1 px-4 py-16 flex items-center justify-center">
        <section className="abhaya-card rounded-2xl p-8 sm:p-10 text-center w-full">
          <span
            className="inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest mb-4"
            style={{ background: "var(--color-sage-tint)", color: "var(--color-forest-ink)" }}
          >
            404 — Page Not Found
          </span>
          <h1 className="text-3xl font-extrabold text-[var(--color-forest-ink)]">
            We couldn&apos;t find that page.
          </h1>
          <p className="mt-3 text-sm text-[var(--color-forest-ink-muted)]">
            Return to the ABHAYA home page or open Live SOS directly if you need immediate assistance.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="btn btn-primary px-6"
            >
              Return Home
            </Link>
            <Link
              href="/sos"
              className="btn btn-emergency px-6"
            >
              Open Live SOS
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
