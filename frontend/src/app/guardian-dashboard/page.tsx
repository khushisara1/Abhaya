"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import { buildSosWebSocketUrl, computeReconnectBackoffMs } from "@/lib/ws";
import { ApiError, apiRequest } from "@/services/api";
import type { SOSActiveListResponse, SOSEvent } from "@/types/sos";

export default function GuardianDashboardPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [alerts, setAlerts] = useState<SOSEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<"idle" | "connected" | "reconnecting">("idle");
  const socketsRef = useRef<Map<string, WebSocket>>(new Map());
  const reconnectTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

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

  const alertIdsKey = useMemo(
    () => alerts.map((alert) => alert.id).sort().join(","),
    [alerts]
  );

  useEffect(() => {
    const activeIds = alertIdsKey ? alertIdsKey.split(",") : [];
    const sockets = socketsRef.current;
    const timers = reconnectTimersRef.current;

    if (!accessToken || activeIds.length === 0) {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      sockets.forEach((ws) => ws.close(1000, "No active alerts"));
      sockets.clear();
      setWsStatus("idle");
      return;
    }

    let disposed = false;

    const connectAlertSocket = (alertId: string, attempt: number) => {
      if (disposed || sockets.has(alertId)) return;

      const wsUrl = buildSosWebSocketUrl(alertId);
      const ws = new WebSocket(wsUrl);
      sockets.set(alertId, ws);

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "auth", token: accessToken }));
        if (!disposed) setWsStatus("connected");
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "location_update") {
            setAlerts((prev) =>
              prev.map((item) =>
                item.id === alertId
                  ? {
                      ...item,
                      battery_level: msg.battery_level ?? item.battery_level,
                      latest_location: {
                        id: Date.now(),
                        sos_event_id: alertId,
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
          } else if (msg.type === "status_update") {
            setAlerts((prev) =>
              prev.map((item) =>
                item.id === alertId
                  ? { ...item, battery_level: msg.battery_level ?? item.battery_level }
                  : item
              )
            );
          } else if (msg.type === "sos_cancelled") {
            ws.close(1000, "SOS cancelled");
            setAlerts((prev) => prev.filter((item) => item.id !== alertId));
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = (closeEvent) => {
        if (sockets.get(alertId) === ws) {
          sockets.delete(alertId);
        }
        // Do not reconnect on clean close, unmount, or policy violation (1008 unauthorized)
        if (disposed || closeEvent.code === 1000 || closeEvent.code === 1008) {
          return;
        }
        setWsStatus("reconnecting");
        const delayMs = computeReconnectBackoffMs(attempt);
        const timer = setTimeout(() => {
          timers.delete(alertId);
          connectAlertSocket(alertId, attempt + 1);
        }, delayMs);
        timers.set(alertId, timer);
      };
    };

    activeIds.forEach((alertId) => connectAlertSocket(alertId, 0));

    return () => {
      disposed = true;
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      sockets.forEach((ws) => ws.close(1000, "Component unmount"));
      sockets.clear();
    };
  }, [accessToken, alertIdsKey]);

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="abhaya-card rounded-2xl p-6 space-y-3">
            <Skeleton className="h-8 w-56" label="Loading guardian dashboard" />
            <Skeleton className="h-24 w-full" label="Loading active alerts" />
          </div>
        ) : !user ? (
          <section className="abhaya-card rounded-2xl p-8 text-center sm:p-10">
            <div
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ background: "var(--color-warning-tint)", color: "var(--color-amber-glow)" }}
            >
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
              Guardian Live Dashboard
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to monitor active SOS alerts from users who have linked you as a trusted guardian.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/login" className="btn btn-primary px-6">
                Sign in
              </Link>
              <Link href="/register" className="btn btn-outline px-6">
                Create account
              </Link>
            </div>
          </section>
        ) : (
          <section className="abhaya-card rounded-2xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--color-sand-divider)" }}>
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ background: "var(--color-warning-tint)", color: "var(--color-amber-glow)" }}
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                  </svg>
                </span>
                <div>
                  <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
                    Guardian Live Alerts
                  </h1>
                  <p className="text-xs text-[var(--color-forest-ink-muted)]">
                    Real-time WebSocket coordinates and telemetry for people you protect.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {wsStatus !== "idle" && (
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      wsStatus === "connected"
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {wsStatus === "connected" ? "Live stream" : "Reconnecting..."}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void loadAlerts()}
                  className="btn btn-outline min-h-[40px] px-4 text-xs font-semibold"
                >
                  🔄 Refresh
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="alert-error mt-4">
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
                    className="rounded-2xl border-2 border-[var(--color-emergency)] bg-[var(--color-emergency-tint)] p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full abhaya-sos-ring" style={{ background: "var(--color-emergency)" }} />
                        <h2 className="text-lg font-bold text-[var(--color-forest-ink)]">
                          {alert.user?.full_name ?? "Protected Contact"} — {alert.trigger_type} SOS
                        </h2>
                      </div>
                      <span className="rounded-full bg-[var(--color-emergency)] px-3 py-1 text-xs font-bold text-white">
                        {alert.status}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[var(--color-forest-ink-muted)]">
                      Started: {new Date(alert.started_at).toLocaleString()}
                      {alert.battery_level !== null ? ` • Battery: ${alert.battery_level}%` : ""}
                    </p>
                    {alert.notes && (
                      <p className="mt-2 text-sm text-[var(--color-forest-ink)] font-medium">
                        User Note: &ldquo;{alert.notes}&rdquo;
                      </p>
                    )}
                    {alert.latest_location ? (
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                        <span className="font-semibold text-[var(--color-forest-ink)] bg-white px-2.5 py-1 rounded-md border border-[var(--color-stone-border)]">
                          📍 {alert.latest_location.latitude.toFixed(5)},{" "}
                          {alert.latest_location.longitude.toFixed(5)}
                        </span>
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${alert.latest_location.latitude}&mlon=${alert.latest_location.longitude}#map=16/${alert.latest_location.latitude}/${alert.latest_location.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline min-h-[32px] px-3 text-xs"
                        >
                          Open in Map ↗
                        </a>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-[var(--color-forest-ink-muted)] italic">
                        Live coordinates restricted or awaiting device location fix.
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-[var(--color-stone-border)] bg-[var(--color-surface-raised)] py-10 px-4 text-center">
                <span
                  className="mb-3 flex h-12 w-12 items-center justify-center rounded-full text-[var(--color-success)]"
                  style={{ background: "var(--color-success-tint)" }}
                >
                  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </span>
                <p className="text-base font-bold text-[var(--color-forest-ink)]">
                  All clear — no active distress alerts
                </p>
                <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)] max-w-sm">
                  People who added you as a guardian currently have no active SOS events. Incoming alerts will stream here in real time.
                </p>
              </div>
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
