"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import {
  enqueueSOSAction,
  flushQueuedSOSActions,
  getQueuedSOSActions,
} from "@/features/sos/offlineQueue";
import { ApiError, apiRequest } from "@/services/api";
import type { SOSActiveListResponse, SOSEvent } from "@/types/sos";

async function readBatteryLevel(): Promise<number | null> {
  try {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number }>;
    };
    if (!nav.getBattery) return null;
    const battery = await nav.getBattery();
    return Math.round(battery.level * 100);
  } catch {
    return null;
  }
}

function readCurrentPosition(): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 }
    );
  });
}

export default function SOSPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [activeSOS, setActiveSOS] = useState<SOSEvent | null>(null);
  const [history, setHistory] = useState<SOSEvent[]>([]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSOSData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [activeRes, historyRes] = await Promise.all([
        apiRequest<SOSActiveListResponse>("/sos/active", {}, accessToken),
        apiRequest<SOSEvent[]>("/sos/history", {}, accessToken),
      ]);
      setActiveSOS(activeRes.my_active_sos);
      setHistory(historyRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load SOS status.");
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    setQueuedCount(getQueuedSOSActions().length);
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadSOSData();

    const handleOnline = async () => {
      const synced = await flushQueuedSOSActions(accessToken);
      setQueuedCount(getQueuedSOSActions().length);
      if (synced > 0) {
        setNotice(`Synced ${synced} offline SOS update(s).`);
        await loadSOSData();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [accessToken, loadSOSData]);

  // Continuous live location broadcasting while SOS is ACTIVE
  useEffect(() => {
    if (!accessToken || !activeSOS || activeSOS.status !== "ACTIVE") return;
    const interval = window.setInterval(async () => {
      const [coords, battery] = await Promise.all([readCurrentPosition(), readBatteryLevel()]);
      if (!coords) return;
      const payload = {
        latitude: coords.lat,
        longitude: coords.lng,
        accuracy_m: coords.accuracy,
        battery_level: battery,
        recorded_at: new Date().toISOString(),
      };
      if (!navigator.onLine) {
        const next = enqueueSOSAction({
          kind: "LOCATION_UPDATE",
          sos_id: activeSOS.id,
          payload,
        });
        setQueuedCount(next.length);
        return;
      }
      try {
        await apiRequest(
          `/sos/${activeSOS.id}/locations`,
          { method: "POST", body: JSON.stringify(payload) },
          accessToken
        );
      } catch {
        const next = enqueueSOSAction({
          kind: "LOCATION_UPDATE",
          sos_id: activeSOS.id,
          payload,
        });
        setQueuedCount(next.length);
      }
    }, 15000);

    return () => window.clearInterval(interval);
  }, [accessToken, activeSOS]);

  async function handleTriggerSOS() {
    if (!accessToken) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);

    const [coords, battery] = await Promise.all([readCurrentPosition(), readBatteryLevel()]);
    const payload = {
      trigger_type: "MANUAL",
      latitude: coords?.lat ?? null,
      longitude: coords?.lng ?? null,
      accuracy_m: coords?.accuracy ?? null,
      battery_level: battery,
      notes: notes.trim() || null,
    };

    if (!navigator.onLine) {
      const next = enqueueSOSAction({ kind: "CREATE_SOS", payload });
      setQueuedCount(next.length);
      setNotice("You appear offline. SOS has been queued and will sync automatically when online.");
      setSubmitting(false);
      return;
    }

    try {
      const created = await apiRequest<SOSEvent>(
        "/sos",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken
      );
      setActiveSOS(created);
      setNotes("");
      setNotice("SOS activated. Accepted guardians have been alerted.");
      await loadSOSData();
    } catch (err) {
      const next = enqueueSOSAction({ kind: "CREATE_SOS", payload });
      setQueuedCount(next.length);
      setError(
        err instanceof ApiError
          ? `${err.message} (Queued locally for retry)`
          : "Network error. SOS queued locally for automatic retry."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelSOS() {
    if (!accessToken || !activeSOS) return;
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest<SOSEvent>(
        `/sos/${activeSOS.id}/cancel`,
        { method: "POST" },
        accessToken
      );
      setActiveSOS(null);
      setNotice("SOS cancelled. Guardians have been notified that you are safe.");
      await loadSOSData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to cancel SOS.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 space-y-4">
            <Skeleton className="h-8 w-52" label="Loading SOS controls" />
            <Skeleton className="h-28 w-full" label="Loading SOS status" />
          </div>
        ) : !user ? (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">Live SOS &amp; Tracker</h1>
            <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to activate SOS alerts and broadcast live location to your trusted guardians.
            </p>
            <div className="mt-5 flex gap-3">
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
              >
                Sign in
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
                  Live SOS &amp; Distress Tracker
                </h1>
                {queuedCount > 0 && (
                  <span className="rounded-full bg-[#fff4e5] px-3 py-1 text-xs font-semibold text-[var(--color-warning)]">
                    {queuedCount} offline update(s) queued
                  </span>
                )}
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

              {loading && !activeSOS ? (
                <div className="mt-6">
                  <Skeleton className="h-24 w-full" label="Checking active SOS" />
                </div>
              ) : activeSOS ? (
                <div className="mt-6 rounded-xl border-2 border-[var(--color-emergency)] bg-[#fdf3f2] p-5">
                  <p className="text-sm font-bold uppercase tracking-wide text-[var(--color-emergency)]">
                    SOS Active — Broadcasting Live Location
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-forest-ink)]">
                    Started at {new Date(activeSOS.started_at).toLocaleString()}
                    {activeSOS.battery_level !== null ? ` • Battery: ${activeSOS.battery_level}%` : ""}
                  </p>
                  {activeSOS.latest_location && (
                    <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                      Last coordinates: {activeSOS.latest_location.latitude.toFixed(5)},{" "}
                      {activeSOS.latest_location.longitude.toFixed(5)}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleCancelSOS()}
                    className="mt-4 min-h-[44px] rounded-lg bg-[var(--color-forest-ink)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    {submitting ? "Cancelling..." : "I am Safe — Cancel SOS"}
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="sos-notes"
                      className="block text-sm font-medium text-[var(--color-forest-ink)]"
                    >
                      Optional context note for guardians
                    </label>
                    <input
                      id="sos-notes"
                      type="text"
                      maxLength={500}
                      placeholder="e.g., Taking auto near Sector 14"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 py-2 text-base text-[var(--color-forest-ink)]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleTriggerSOS()}
                    className="min-h-[52px] w-full rounded-xl bg-[var(--color-emergency)] px-6 py-3 text-base font-bold text-white hover:opacity-95 disabled:opacity-60 sm:w-auto"
                  >
                    {submitting ? "Activating SOS..." : "Activate Emergency SOS"}
                  </button>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
              <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
                Emergency Event History
              </h2>
              {loading && history.length === 0 ? (
                <div className="mt-4 space-y-2">
                  <Skeleton className="h-12 w-full" label="Loading SOS history" />
                  <Skeleton className="h-12 w-full" label="Loading SOS history" />
                </div>
              ) : history.length > 0 ? (
                <ul className="mt-4 divide-y divide-[var(--color-sand-divider)]">
                  {history.map((ev) => (
                    <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="text-sm font-semibold text-[var(--color-forest-ink)]">
                          {ev.trigger_type} SOS • {ev.status}
                        </p>
                        <p className="text-xs text-[var(--color-forest-ink-muted)]">
                          {new Date(ev.started_at).toLocaleString()}
                          {ev.notes ? ` — ${ev.notes}` : ""}
                        </p>
                      </div>
                      {ev.battery_level !== null && (
                        <span className="text-xs font-medium text-[var(--color-forest-ink-muted)]">
                          Battery {ev.battery_level}%
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[var(--color-forest-ink-muted)]">
                  No emergency events recorded.
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
