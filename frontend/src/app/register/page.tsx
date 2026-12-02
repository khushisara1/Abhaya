"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { useAuth } from "@/features/auth/AuthContext";
import {
  buildE164Phone,
  validateEmailFormat,
  validatePhoneDigits,
} from "@/lib/validation";
import { ApiError } from "@/services/api";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [preferredLang, setPreferredLang] = useState("en");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextFieldErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      nextFieldErrors.full_name = "Full name must be at least 2 characters.";
    }
    const emailError = validateEmailFormat(email);
    if (emailError) {
      nextFieldErrors.email = emailError;
    }
    const phoneError = validatePhoneDigits(countryCode, phoneDigits);
    if (phoneError) {
      nextFieldErrors.phone_e164 = phoneError;
    }
    if (password.length < 8) {
      nextFieldErrors.password = "Password must be at least 8 characters.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const phoneE164 = buildE164Phone(countryCode, phoneDigits);
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        ...(phoneE164 ? { phone_e164: phoneE164 } : {}),
        password,
        preferred_lang: preferredLang,
      });
      router.push("/guardians");
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        } else {
          setError(err.message);
        }
      } else {
        setError("Unable to create account right now.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main
        id="main-content"
        className="flex flex-1 flex-col items-center justify-center px-4 py-12"
        style={{ background: "linear-gradient(170deg, var(--color-warm-cream) 60%, var(--color-sage-tint))" }}
      >
        <div className="w-full max-w-sm">
          {/* Logo mark */}
          <div className="mb-6 flex flex-col items-center gap-2">
            <span
              className="inline-flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-extrabold text-white"
              style={{
                background: "linear-gradient(135deg, var(--color-sage-green) 0%, var(--color-sage-green-dark) 100%)",
                boxShadow: "var(--shadow-md)",
              }}
              aria-hidden="true"
            >
              A
            </span>
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--color-forest-ink-muted)" }}>
              ABHAYA · PERSONAL SAFETY
            </span>
          </div>

          <section
            className="rounded-2xl p-7 sm:p-8"
            style={{ background: "var(--color-white)", boxShadow: "var(--shadow-lg)", border: "1px solid var(--color-stone-border)" }}
          >
            <h1 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--color-forest-ink)" }}>
              Create your account
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: "var(--color-forest-ink-muted)" }}>
              Set up your profile and connect trusted guardians.
            </p>

            {error && (
              <div role="alert" className="alert-error mt-4">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--color-forest-ink)" }}>
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  aria-invalid={Boolean(fieldErrors.full_name)}
                  aria-describedby={fieldErrors.full_name ? "reg-name-error" : undefined}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearFieldError("full_name");
                  }}
                  className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                  style={{ border: `1px solid ${fieldErrors.full_name ? "#b91c1c" : "var(--color-stone-border)"}` }}
                />
                {fieldErrors.full_name && (
                  <p id="reg-name-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.full_name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--color-forest-ink)" }}>
                  Email address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "reg-email-error" : undefined}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError("email");
                  }}
                  className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                  style={{ border: `1px solid ${fieldErrors.email ? "#b91c1c" : "var(--color-stone-border)"}` }}
                />
                {fieldErrors.email && (
                  <p id="reg-email-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--color-forest-ink)" }}>
                  Phone{" "}
                  <span className="font-normal text-xs" style={{ color: "var(--color-forest-ink-muted)" }}>
                    optional · WhatsApp SOS alerts
                  </span>
                </label>
                <PhoneInput
                  id="reg-phone"
                  countryCode={countryCode}
                  onCountryCodeChange={(code) => {
                    setCountryCode(code);
                    clearFieldError("phone_e164");
                  }}
                  digits={phoneDigits}
                  onDigitsChange={(digits) => {
                    setPhoneDigits(digits);
                    clearFieldError("phone_e164");
                  }}
                  error={fieldErrors.phone_e164}
                  disabled={submitting}
                />
              </div>

              <div>
                <label htmlFor="reg-lang" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--color-forest-ink)" }}>
                  Preferred language
                </label>
                <select
                  id="reg-lang"
                  value={preferredLang}
                  onChange={(e) => {
                    setPreferredLang(e.target.value);
                    clearFieldError("preferred_lang");
                  }}
                  className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                  style={{ border: "1px solid var(--color-stone-border)", backgroundColor: "var(--color-white)" }}
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
                {fieldErrors.preferred_lang && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.preferred_lang}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--color-forest-ink)" }}>
                  Password{" "}
                  <span className="font-normal text-xs" style={{ color: "var(--color-forest-ink-muted)" }}>
                    minimum 8 characters
                  </span>
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "reg-password-error" : undefined}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError("password");
                  }}
                  className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                  style={{ border: `1px solid ${fieldErrors.password ? "#b91c1c" : "var(--color-stone-border)"}` }}
                />
                {fieldErrors.password && (
                  <p id="reg-password-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-amber w-full mt-2"
                style={{ fontSize: "0.9375rem" }}
              >
                {submitting ? "Creating account…" : "Create account"}
              </button>
            </form>

            <p className="mt-5 text-center text-sm" style={{ color: "var(--color-forest-ink-muted)" }}>
              Already have an account?{" "}
              <Link href="/login" className="font-semibold underline underline-offset-2" style={{ color: "var(--color-walnut-brown)" }}>
                Sign in
              </Link>
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
