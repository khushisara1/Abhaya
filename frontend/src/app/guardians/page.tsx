"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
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
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="space-y-4 rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
            <Skeleton className="h-7 w-48" label="Loading guardians header" />
            <Skeleton className="h-24 w-full" label="Loading guardians list" />
          </div>
        ) : !user ? (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
              Trusted Guardians
            </h1>
            <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to invite trusted contacts or respond to guardian invitations.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-stone-border)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
              >
                Create account
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
              <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
                Trusted Guardians
              </h1>
              <p className="mt-1 text-sm text-[var(--color-forest-ink-muted)]">
                Invite people you trust to receive SOS alerts and view your live location during an
                active emergency.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[var(--color-error)] bg-[#fdf3f2] px-4 py-3 text-sm text-[var(--color-error)]"
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  role="status"
                  className="mt-4 rounded-lg border border-[var(--color-success)] bg-[var(--color-sage-tint)] px-4 py-3 text-sm text-[var(--color-forest-ink)]"
                >
                  {notice}
                </div>
              )}

              <form onSubmit={handleInvite} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="invite-email"
                    className="block text-sm font-medium text-[var(--color-forest-ink)]"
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
                    className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
                  />
                </div>
                <label className="flex min-h-[44px] items-center gap-2 text-sm text-[var(--color-forest-ink)]">
                  <input
                    type="checkbox"
                    checked={canViewLocation}
                    onChange={(e) => setCanViewLocation(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Allow live location
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-lg bg-[var(--color-amber-glow)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:opacity-90 disabled:opacity-60"
                >
                  {submitting ? "Sending..." : "Invite guardian"}
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
              <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">My Guardians</h2>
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
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-semibold text-[var(--color-forest-ink)]">
                          {link.guardian_user?.full_name ?? "Guardian"}
                        </p>
                        <p className="text-xs text-[var(--color-forest-ink-muted)]">
                          {link.guardian_user?.email} • Status: {link.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleLocation(link)}
                          className="min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-xs font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
                        >
                          {link.can_view_live_location ? "Live Location: On" : "Live Location: Off"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRemove(link.id)}
                          className="min-h-[44px] rounded-lg border border-[var(--color-error)] px-3 py-2 text-xs font-semibold text-[var(--color-error)] hover:bg-[#fdf3f2]"
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[var(--color-forest-ink-muted)]">
                  You have not added any trusted guardians yet.
                </p>
              )}
            </section>

            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
              <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
                People You Protect
              </h2>
              {loading && !data ? (
                <div className="mt-4">
                  <Skeleton className="h-14 w-full" label="Loading protected users" />
                </div>
              ) : data?.protecting_users.length ? (
                <ul className="mt-4 divide-y divide-[var(--color-sand-divider)]">
                  {data.protecting_users.map((link) => (
                    <li
                      key={link.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-semibold text-[var(--color-forest-ink)]">
                          {link.user?.full_name ?? "User"}
                        </p>
                        <p className="text-xs text-[var(--color-forest-ink-muted)]">
                          {link.user?.email} • Status: {link.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {link.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() => void handleAccept(link.id)}
                            className="min-h-[44px] rounded-lg bg-[var(--color-sage-green)] px-4 py-2 text-xs font-semibold text-[var(--color-forest-ink)]"
                          >
                            Accept
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleRemove(link.id)}
                          className="min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-xs font-semibold text-[var(--color-forest-ink)]"
                        >
                          Leave
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[var(--color-forest-ink-muted)]">
                  No incoming guardian invitations or active links.
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
