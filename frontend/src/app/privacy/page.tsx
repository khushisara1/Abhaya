import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <article className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">Privacy Policy</h1>
          <p className="text-sm text-[var(--color-forest-ink-muted)]">
            SurakshaAI (ABHAYA) is designed with data minimization, explicit consent, and user
            control as core requirements.
          </p>

          <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
            1. Microphone &amp; Acoustic Processing
          </h2>
          <p className="text-sm text-[var(--color-forest-ink-muted)]">
            Acoustic distress detection runs strictly on-device in your browser using Web Audio API
            and TensorFlow.js. Raw microphone audio is never uploaded or stored on our servers by
            default.
          </p>

          <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
            2. Location &amp; Emergency Data
          </h2>
          <p className="text-sm text-[var(--color-forest-ink-muted)]">
            Live coordinates and battery status are only broadcast during an active SOS event to
            trusted guardians you have explicitly linked and permitted. Community incident reports
            displayed on the public map are anonymized and never expose reporter identities.
          </p>

          <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
            3. Deletion &amp; Control
          </h2>
          <p className="text-sm text-[var(--color-forest-ink-muted)]">
            You can revoke guardian access at any time or permanently delete your account via your
            authenticated profile endpoint.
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
    </div>
  );
}
