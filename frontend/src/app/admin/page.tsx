"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError, apiRequest } from "@/services/api";

interface OverviewMetrics {
  total_users: number;
  active_sos_count: number;
  pending_incidents_count: number;
  verified_incidents_count: number;
}

interface AdminIncident {
  id: string;
  latitude: number;
  longitude: number;
  category: string;
  severity: number;
  moderation_status: string;
  description: string | null;
  occurred_at: string;
}

interface AuditLogEntry {
  id: number;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

interface CorpusDoc {
  source_id: string;
  title: string;
  section: string;
  jurisdiction: string;
  language: string;
}

export default function AdminDashboardPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [overview, setOverview] = useState<OverviewMetrics | null>(null);
  const [pending, setPending] = useState<AdminIncident[]>([]);
  const [corpus, setCorpus] = useState<CorpusDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAuthorized = user?.role === "admin" || user?.role === "authority";

  const loadAdminData = useCallback(async () => {
    if (!accessToken || !isAuthorized) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, pend, corp] = await Promise.all([
        apiRequest<OverviewMetrics>("/admin/overview", {}, accessToken),
        apiRequest<AdminIncident[]>("/admin/incidents/pending", {}, accessToken),
        apiRequest<CorpusDoc[]>("/admin/corpus", {}, accessToken),
      ]);
      setOverview(ov);
      setPending(pend);
      setCorpus(corp);
      if (user?.role === "admin") {
        const logs = await apiRequest<AuditLogEntry[]>("/admin/audit-logs", {}, accessToken);
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load admin portal.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAuthorized, user?.role]);

  useEffect(() => {
    if (accessToken && isAuthorized) {
      void loadAdminData();
    }
  }, [accessToken, isAuthorized, loadAdminData]);

  async function handleModerate(id: string, moderation_status: "VERIFIED" | "REJECTED") {
    if (!accessToken) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest<AdminIncident>(
        `/admin/incidents/${id}`,
        { method: "PATCH", body: JSON.stringify({ moderation_status }) },
        accessToken
      );
      setNotice(`Incident marked as ${moderation_status} (audit logged).`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Moderation action failed.");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        {authLoading ? (
          <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 space-y-3">
            <Skeleton className="h-8 w-56" label="Loading admin portal" />
            <Skeleton className="h-28 w-full" label="Loading metrics" />
          </div>
        ) : !user || !isAuthorized ? (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
              Administrative &amp; Institutional Portal
            </h1>
            <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
              Access restricted to authorized <code>admin</code> or <code>authority</code> accounts.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
            >
              Sign in
            </Link>
          </section>
        ) : (
          <>
            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
                    Admin &amp; Institutional Portal
                  </h1>
                  <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                    Aggregated non-PII metrics, incident moderation, and immutable audit trails.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAdminData()}
                  className="min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
                >
                  Refresh
                </button>
              </div>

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

              <div className="mt-5 grid gap-4 sm:grid-cols-4">
                {loading && !overview ? (
                  [1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-20 w-full" label="Loading metric" />
                  ))
                ) : (
                  <>
                    <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
                      <p className="text-xs text-[var(--color-forest-ink-muted)]">Registered Users</p>
                      <p className="mt-1 text-2xl font-bold">{overview?.total_users ?? 0}</p>
                    </div>
                    <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
                      <p className="text-xs text-[var(--color-forest-ink-muted)]">Active SOS</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--color-emergency)]">
                        {overview?.active_sos_count ?? 0}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
                      <p className="text-xs text-[var(--color-forest-ink-muted)]">Pending Incidents</p>
                      <p className="mt-1 text-2xl font-bold">{overview?.pending_incidents_count ?? 0}</p>
                    </div>
                    <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
                      <p className="text-xs text-[var(--color-forest-ink-muted)]">Verified Hotspots</p>
                      <p className="mt-1 text-2xl font-bold text-[var(--color-success)]">
                        {overview?.verified_incidents_count ?? 0}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
              <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
                Pending Incident Moderation
              </h2>
              {pending.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--color-forest-ink-muted)]">
                  No pending incident reports.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--color-sand-divider)]">
                  {pending.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--color-forest-ink)]">
                          {item.category.replace("_", " ")} (Severity {item.severity}/5)
                        </p>
                        <p className="text-xs text-[var(--color-forest-ink-muted)]">
                          {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)} •{" "}
                          {item.description ?? "No description"}
                        </p>
                      </div>
                      {user.role === "admin" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleModerate(item.id, "VERIFIED")}
                            className="min-h-[44px] rounded-lg bg-[var(--color-sage-green)] px-3 py-1 text-xs font-semibold text-[var(--color-forest-ink)]"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleModerate(item.id, "REJECTED")}
                            className="min-h-[44px] rounded-lg border border-[var(--color-error)] px-3 py-1 text-xs font-semibold text-[var(--color-error)]"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
              <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
                Verified Legal Corpus ({corpus.length} sources)
              </h2>
              <ul className="mt-3 divide-y divide-[var(--color-sand-divider)] text-sm">
                {corpus.map((doc) => (
                  <li key={doc.source_id} className="py-2">
                    <span className="font-semibold">[{doc.source_id}]</span> {doc.title} —{" "}
                    <span className="text-[var(--color-forest-ink-muted)]">{doc.section}</span>
                  </li>
                ))}
              </ul>
            </section>

            {user.role === "admin" && (
              <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
                <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
                  Immutable Audit Logs
                </h2>
                <ul className="mt-3 divide-y divide-[var(--color-sand-divider)] text-xs">
                  {auditLogs.map((log) => (
                    <li key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                      <span>
                        <strong>{log.action}</strong> • {log.target_type}:{log.target_id}
                      </span>
                      <span className="text-[var(--color-forest-ink-muted)]">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
