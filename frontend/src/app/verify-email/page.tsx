"use client";

import Link from "next/link";
import React, { useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError, apiRequest } from "@/services/api";
import type { UserSummary } from "@/types/auth";

interface SendVerificationResponse {
  message: string;
  already_verified: boolean;
  delivery_mode: string;
  dev_code?: string | null;
}

export default function VerifyEmailPage() {
  const { user, accessToken, isLoading, updateUser } = useAuth();
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSendCode() {
    if (!accessToken) return;
    setError(null);
    setNotice(null);
    setSending(true);
    try {
      const res = await apiRequest<SendVerificationResponse>(
        "/auth/email/send-verification",
        { method: "POST" },
        accessToken
      );
      if (res.already_verified && user) {
        updateUser({ ...user, is_email_verified: true });
        setNotice("Your email is already verified.");
        return;
      }
      setCodeSent(true);
      setDevCode(res.dev_code ?? null);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send verification code.");
    } finally {
      setSending(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    const cleaned = code.replace(/\D/g, "");
    if (cleaned.length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setError(null);
    setNotice(null);
    setVerifying(true);
    try {
      const updatedUser = await apiRequest<UserSummary>(
        "/auth/email/verify",
        {
          method: "POST",
          body: JSON.stringify({ code: cleaned }),
        },
        accessToken
      );
      updateUser(updatedUser);
      setNotice("Email verified successfully.");
      setDevCode(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invalid or expired verification code.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-10 sm:px-6">
        <div className="abhaya-card w-full rounded-2xl p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
            Verify your email
          </h1>

          {isLoading ? (
            <p className="mt-4 text-sm text-[var(--color-forest-ink-muted)]">Checking session...</p>
          ) : !user ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm text-[var(--color-forest-ink-muted)]">
                Sign in to verify your account email address.
              </p>
              <Link href="/login" className="btn btn-primary inline-flex px-5">
                Sign in
              </Link>
            </div>
          ) : user.is_email_verified ? (
            <div className="mt-5 space-y-4">
              <div role="status" className="alert-success">
                Your email ({user.email}) is verified.
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/guardians" className="btn btn-primary px-5">
                  Manage guardians
                </Link>
                <Link href="/" className="btn btn-outline px-5">
                  Back to home
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              <p className="text-sm text-[var(--color-forest-ink-muted)]">
                Send a 6-digit verification code to{" "}
                <strong className="text-[var(--color-forest-ink)]">{user.email}</strong>.
              </p>

              {error && (
                <div role="alert" className="alert-error">
                  {error}
                </div>
              )}
              {notice && (
                <div role="status" className="alert-success">
                  {notice}
                </div>
              )}
              {devCode && (
                <div
                  role="status"
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
                >
                  <strong>Local dev code:</strong>{" "}
                  <span className="font-mono text-sm font-bold tracking-widest">{devCode}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleSendCode()}
                disabled={sending}
                className="btn btn-outline min-h-[44px] w-full"
              >
                {sending
                  ? "Sending code..."
                  : codeSent
                    ? "Resend verification code"
                    : "Send verification code"}
              </button>

              <form onSubmit={handleVerify} className="space-y-4 border-t border-[var(--color-sand-divider)] pt-4">
                <div>
                  <label
                    htmlFor="email-otp"
                    className="mb-1 block text-sm font-semibold text-[var(--color-forest-ink)]"
                  >
                    6-digit verification code
                  </label>
                  <input
                    id="email-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="min-h-[44px] w-full rounded-lg px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em]"
                    style={{ border: "1px solid var(--color-stone-border)" }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying || code.length !== 6}
                  className="btn btn-primary min-h-[44px] w-full"
                >
                  {verifying ? "Verifying..." : "Verify email"}
                </button>
              </form>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
