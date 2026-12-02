"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import {
  buildE164Phone,
  PhoneInput,
  validateLocalPhoneDigits,
} from "@/components/ui/PhoneInput";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError } from "@/services/api";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [preferredLang, setPreferredLang] = useState("en");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const localErr = validateLocalPhoneDigits(countryCode, phoneDigits);
    setPhoneError(localErr);
    if (localErr) return;

    setSubmitting(true);
    try {
      await register({
        full_name: fullName,
        email,
        phone_e164: buildE164Phone(countryCode, phoneDigits),
        password,
        preferred_lang: preferredLang,
      });
      router.push("/guardians");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to create account right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">Create your account</h1>
          <p className="mt-1 text-sm text-[var(--color-forest-ink-muted)]">
            Set up your profile and connect trusted guardians.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[var(--color-error)] bg-[#fdf3f2] px-4 py-3 text-sm text-[var(--color-error)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="block text-sm font-medium text-[var(--color-forest-ink)]"
              >
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-sm font-medium text-[var(--color-forest-ink)]"
              >
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
              />
            </div>

            <PhoneInput
              id="reg-phone"
              countryCode={countryCode}
              digits={phoneDigits}
              onCountryCodeChange={setCountryCode}
              onDigitsChange={(val) => {
                setPhoneDigits(val);
                if (phoneError) setPhoneError(null);
              }}
              error={phoneError}
            />

            <div>
              <label
                htmlFor="reg-lang"
                className="block text-sm font-medium text-[var(--color-forest-ink)]"
              >
                Preferred language
              </label>
              <select
                id="reg-lang"
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-sm font-medium text-[var(--color-forest-ink)]"
              >
                Password (minimum 8 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-lg bg-[var(--color-amber-glow)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[var(--color-forest-ink-muted)]">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[var(--color-walnut-brown)] underline">
              Sign in
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
