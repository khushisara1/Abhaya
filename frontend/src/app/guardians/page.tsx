"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError, apiRequest } from "@/services/api";
import type { GuardianLink, GuardianListResponse } from "@/types/auth";

export default function GuardiansPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [data, setData] = useState<GuardianListResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [canViewLocation, setCanViewLocation] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadGuardians = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await apiRequest<GuardianListResponse>("/guardians", {}, accessToken);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load guardian links.");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (accessToken) {
      void loadGuardians();
    }
  }, [accessToken, loadGuardians]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await apiRequest<GuardianLink>(
        "/guardians/invite",
        {
          method: "POST",
          body: JSON.stringify({
            guardian_email: inviteEmail,
            can_view_live_location: canViewLocation,
          }),
        },
        accessToken
      );
      setInviteEmail("");
      setNotice("Guardian invitation sent.");
      await loadGuardians();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAccept(linkId: string) {
    if (!accessToken) return;
    setError(null);
    try {
      await apiRequest<GuardianLink>(
        `/guardians/${linkId}/accept`,
        { method: "PATCH" },
        accessToken
      );
      setNotice("Invitation accepted.");
      await loadGuardians();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not accept invitation.");
    }
  }

  async function handleToggleLocation(link: GuardianLink) {
    if (!accessToken) return;
    setError(null);
    try {
      await apiRequest<GuardianLink>(
        `/guardians/${link.id}/permissions`,
        {
          method: "PATCH",
          body: JSON.stringify({ can_view_live_location: !link.can_view_live_location }),
        },
        accessToken
      );
      await loadGuardians();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update permissions.");
    }
  }

  async function handleRemove(linkId: string) {
    if (!accessToken) return;
    setError(null);
    try {
      await apiRequest<void>(`/guardians/${linkId}`, { method: "DELETE" }, accessToken);
      setNotice("Guardian link removed.");
      await loadGuardians();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove guardian.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="space-y-4 rounded-2xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 shadow-sm">
            <Skeleton className="h-7 w-48" label="Loading guardians header" />
            <Skeleton className="h-24 w-full" label="Loading guardians list" />
          </div>
        ) : !user ? (
          <section className="abhaya-card rounded-2xl p-8 text-center sm:p-10">
            <div
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ background: "var(--color-sage-tint)", color: "var(--color-sage-green)" }}
            >
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
              Trusted Guardians Network
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to invite trusted contacts or respond to guardian invitations to build your safety circle.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className="btn btn-primary px-6"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="btn btn-outline px-6"
              >
                Create account
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            <section className="abhaya-card rounded-2xl p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--color-sage-green)]"
                  style={{ background: "var(--color-sage-tint)" }}
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.765z" />
                  </svg>
                </span>
                <div>
                  <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
                    Invite a Trusted Guardian
                  </h1>
                  <p className="text-xs text-[var(--color-forest-ink-muted)]">
                    They will receive SOS notifications and your live coordinates during an active emergency.
                  </p>
                </div>
              </div>

              {error && (
                <div role="alert" className="alert-error mt-4">
                  {error}
                </div>
              )}
              {notice && (
                <div role="status" className="alert-success mt-4">
                  {notice}
                </div>
              )}

              <form onSubmit={handleInvite} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="invite-email"
                    className="block text-sm font-semibold mb-1 text-[var(--color-forest-ink)]"
                  >
                    Guardian&apos;s registered email
                  </label>
                  <input
                    id="invite-email"
                    type="email"
                    required
                    placeholder="guardian@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                    style={{ border: "1px solid var(--color-stone-border)" }}
                  />
                </div>
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium text-[var(--color-forest-ink)]">
                  <input
                    type="checkbox"
                    checked={canViewLocation}
                    onChange={(e) => setCanViewLocation(e.target.checked)}
                    className="h-4 w-4 rounded text-[var(--color-sage-green)]"
                  />
                  Allow live location
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-amber min-h-[44px] px-5 text-sm"
                >
                  {submitting ? "Sending..." : "Invite guardian"}
                </button>
              </form>
            </section>

            <section className="abhaya-card rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[var(--color-forest-ink)]">My Guardians</h2>
                <span className="text-xs text-[var(--color-forest-ink-muted)] font-medium">
                  {data?.my_guardians.length ?? 0} connected
                </span>
              </div>
              {loading && !data ? (
                <div className="mt-4 space-y-3">
                  <Skeleton className="h-14 w-full" label="Loading my guardians" />
                  <Skeleton className="h-14 w-full" label="Loading my guardians" />
                </div>
              ) : data?.my_guardians.length ? (
                <ul className="mt-4 divide-y divide-[var(--color-sand-divider)]">
                  {data.my_guardians.map((link) => (
                    <li
                      key={link.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold"
                          style={{ background: "var(--color-sage-tint)", color: "var(--color-sage-green-dark)" }}
                        >
                          {(link.guardian_user?.full_name ?? "G").charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-sm text-[var(--color-forest-ink)]">
                            {link.guardian_user?.full_name ?? "Guardian"}
                          </p>
                          <p className="text-xs text-[var(--color-forest-ink-muted)]">
                            {link.guardian_user?.email} • Status:{" "}
                            <span className="font-semibold uppercase text-[10px]">
                              {link.status}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleLocation(link)}
                          className="btn btn-outline min-h-[38px] px-3 py-1.5 text-xs font-semibold"
                        >
                          {link.can_view_live_location ? "📍 Location: On" : "Location: Off"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRemove(link.id)}
                          className="btn min-h-[38px] rounded-lg border border-[var(--color-error)] px-3 py-1.5 text-xs font-semibold text-[var(--color-error)] hover:bg-[#fdf3f2]"
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[var(--color-forest-ink-muted)]">
                  You have not added any trusted guardians yet. Add your trusted contacts above.
                </p>
              )}
            </section>

            <section className="abhaya-card rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[var(--color-forest-ink)]">
                  People You Protect
                </h2>
                <span className="text-xs text-[var(--color-forest-ink-muted)] font-medium">
                  {data?.protecting_users.length ?? 0} protecting
                </span>
              </div>
              {loading && !data ? (
                <div className="mt-4">
                  <Skeleton className="h-14 w-full" label="Loading protected users" />
                </div>
              ) : data?.protecting_users.length ? (
                <ul className="mt-4 divide-y divide-[var(--color-sand-divider)]">
                  {data.protecting_users.map((link) => (
                    <li
                      key={link.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold"
                          style={{ background: "var(--color-warning-tint)", color: "var(--color-warning)" }}
                        >
                          {(link.user?.full_name ?? "U").charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-sm text-[var(--color-forest-ink)]">
                            {link.user?.full_name ?? "User"}
                          </p>
                          <p className="text-xs text-[var(--color-forest-ink-muted)]">
                            {link.user?.email} • Status:{" "}
                            <span className="font-semibold uppercase text-[10px]">
                              {link.status}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {link.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() => void handleAccept(link.id)}
                            className="btn btn-primary min-h-[38px] px-3.5 py-1.5 text-xs font-semibold"
                          >
                            Accept
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleRemove(link.id)}
                          className="btn btn-outline min-h-[38px] px-3 py-1.5 text-xs font-semibold"
                        >
                          Leave
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[var(--color-forest-ink-muted)]">
                  No incoming guardian invitations or active protector links.
                </p>
              )}
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
