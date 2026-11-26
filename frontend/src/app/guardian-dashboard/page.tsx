"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError, apiRequest } from "@/services/api";
import type { SOSActiveListResponse, SOSEvent } from "@/types/sos";

const WS_BASE_URL =
  (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1").replace(
    /^http/,
    "ws"
  );

export default function GuardianDashboardPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [alerts, setAlerts] = useState<SOSEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await apiRequest<SOSActiveListResponse>("/sos/active", {}, accessToken);
      setAlerts(res.guardian_active_alerts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load guardian alerts.");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (accessToken) {
      void loadAlerts();
    }
  }, [accessToken, loadAlerts]);

  useEffect(() => {
    if (!accessToken || alerts.length === 0) return;

    const sockets = alerts.map((alert) => {
      const ws = new WebSocket(`${WS_BASE_URL}/ws/sos/${alert.id}?token=${accessToken}`);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "location_update") {
            setAlerts((prev) =>
              prev.map((item) =>
                item.id === alert.id
                  ? {
                      ...item,
                      battery_level: msg.battery_level ?? item.battery_level,
                      latest_location: {
                        id: Date.now(),
                        sos_event_id: alert.id,
                        latitude: msg.latitude,
                        longitude: msg.longitude,
                        accuracy_m: msg.accuracy_m ?? null,
                        battery_level: msg.battery_level ?? null,
                        recorded_at: msg.recorded_at,
                      },
                    }
                  : item
              )
            );
          } else if (msg.type === "sos_cancelled") {
            setAlerts((prev) => prev.filter((item) => item.id !== alert.id));
          }
        } catch {
          // ignore malformed frames
        }
      };
      return ws;
    });

    return () => {
      sockets.forEach((ws) => ws.close());
    };
  }, [accessToken, alerts]);

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 space-y-3">
            <Skeleton className="h-8 w-56" label="Loading guardian dashboard" />
            <Skeleton className="h-24 w-full" label="Loading active alerts" />
          </div>
        ) : !user ? (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
              Guardian Live Dashboard
            </h1>
            <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to monitor active SOS alerts from users who have linked you as a guardian.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
            >
              Sign in
            </Link>
          </section>
        ) : (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
                  Guardian Live Dashboard
                </h1>
                <p className="mt-1 text-sm text-[var(--color-forest-ink-muted)]">
                  Real-time SOS alerts and coordinates for people you protect.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadAlerts()}
                className="min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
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

            {loading && alerts.length === 0 ? (
              <div className="mt-6 space-y-3">
                <Skeleton className="h-24 w-full" label="Loading active alerts" />
              </div>
            ) : alerts.length > 0 ? (
              <div className="mt-6 space-y-4">
                {alerts.map((alert) => (
                  <article
                    key={alert.id}
                    className="rounded-xl border-2 border-[var(--color-emergency)] bg-[#fdf3f2] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-[var(--color-forest-ink)]">
                        {alert.user?.full_name ?? "Protected User"} — {alert.trigger_type} SOS
                      </h2>
                      <span className="rounded-full bg-[var(--color-emergency)] px-3 py-1 text-xs font-bold text-white">
                        {alert.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[var(--color-forest-ink-muted)]">
                      Started: {new Date(alert.started_at).toLocaleString()}
                      {alert.battery_level !== null ? ` • Battery: ${alert.battery_level}%` : ""}
                    </p>
                    {alert.notes && (
                      <p className="mt-2 text-sm text-[var(--color-forest-ink)]">
                        Note: {alert.notes}
                      </p>
                    )}
                    {alert.latest_location ? (
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                        <span className="font-medium text-[var(--color-forest-ink)]">
                          Coordinates: {alert.latest_location.latitude.toFixed(5)},{" "}
                          {alert.latest_location.longitude.toFixed(5)}
                        </span>
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${alert.latest_location.latitude}&mlon=${alert.latest_location.longitude}#map=16/${alert.latest_location.latitude}/${alert.latest_location.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[var(--color-walnut-brown)] underline"
                        >
                          Open in OpenStreetMap
                        </a>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-[var(--color-forest-ink-muted)]">
                        Live location not available or restricted by user permissions.
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-sage-tint)] p-5">
                <p className="text-sm font-medium text-[var(--color-forest-ink)]">
                  All clear — no active SOS alerts from your protected contacts.
                </p>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
