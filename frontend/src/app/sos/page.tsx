"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import {
  cancelQueuedSOSAction,
  enqueueSOSAction,
  flushQueuedSOSActions,
  getQueuedSOSActions,
  retryFailedSOSActions,
  type QueuedSOSAction,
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

type LocationReadStatus = "ok" | "permission_denied" | "unavailable" | "timeout";

interface LocationReadResult {
  coords: { lat: number; lng: number; accuracy: number } | null;
  status: LocationReadStatus;
}

function readCurrentPosition(): Promise<LocationReadResult> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ coords: null, status: "unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          coords: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          },
          status: "ok",
        }),
      (geoErr) => {
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          resolve({ coords: null, status: "permission_denied" });
        } else if (geoErr.code === geoErr.TIMEOUT) {
          resolve({ coords: null, status: "timeout" });
        } else {
          resolve({ coords: null, status: "unavailable" });
        }
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 }
    );
  });
}

function formatLocationWarning(status: LocationReadStatus): string | null {
  if (status === "permission_denied") {
    return "Browser location permission was denied. SOS is active without GPS coordinates — enable location access for live tracking.";
  }
  if (status === "timeout") {
    return "GPS fix timed out. SOS is active without initial coordinates; retrying on the next 15s pulse.";
  }
  if (status === "unavailable") {
    return "Geolocation is unavailable in this browser/device. SOS is active without GPS coordinates.";
  }
  return null;
}

export default function SOSPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [activeSOS, setActiveSOS] = useState<SOSEvent | null>(null);
  const [history, setHistory] = useState<SOSEvent[]>([]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [queuedActions, setQueuedActions] = useState<QueuedSOSAction[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deliveryWarning, setDeliveryWarning] = useState<string | null>(null);
  const queuedCount = queuedActions.length;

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
    setQueuedActions(getQueuedSOSActions());
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOffline = () => setIsOnline(false);
    const onOnlineStatus = () => setIsOnline(true);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnlineStatus);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnlineStatus);
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    void loadSOSData();

    const handleOnline = async () => {
      setIsOnline(true);
      const result = await flushQueuedSOSActions(accessToken);
      setQueuedActions(result.remaining);
      if (result.synced > 0) {
        setNotice(`Synced ${result.synced} offline SOS update(s).`);
        await loadSOSData();
      }
      if (result.failed > 0) {
        setError(
          `${result.failed} queued SOS action(s) failed after retries. Review or retry below.`
        );
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [accessToken, loadSOSData]);

  useEffect(() => {
    if (!accessToken || !activeSOS || activeSOS.status !== "ACTIVE") return;
    const interval = window.setInterval(async () => {
      const [locResult, battery] = await Promise.all([readCurrentPosition(), readBatteryLevel()]);
      if (!locResult.coords) {
        const locWarn = formatLocationWarning(locResult.status);
        if (locWarn) setDeliveryWarning(locWarn);
        return;
      }
      const coords = locResult.coords;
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
        setQueuedActions(next);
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
        setQueuedActions(next);
      }
    }, 15000);

    return () => window.clearInterval(interval);
  }, [accessToken, activeSOS]);

  async function handleTriggerSOS() {
    if (!accessToken) return;
    setError(null);
    setNotice(null);
    setDeliveryWarning(null);
    setSubmitting(true);

    const [locResult, battery] = await Promise.all([readCurrentPosition(), readBatteryLevel()]);
    const coords = locResult.coords;
    const warnings: string[] = [];
    const locWarn = formatLocationWarning(locResult.status);
    if (locWarn) {
      warnings.push(locWarn);
    }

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
      setQueuedActions(next);
      if (warnings.length > 0) setDeliveryWarning(warnings.join(" "));
      setNotice("Queued — waiting for connection (not yet delivered).");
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

      const summary = created.notification_summary;
      if (summary) {
        if (summary.total_guardians === 0) {
          warnings.push("No accepted guardians are linked to your account yet.");
        } else if ((summary.whatsapp_failed ?? 0) > 0) {
          warnings.push("Guardian Dashboard alerted, but WhatsApp delivery failed for one or more guardians.");
        } else if ((summary.whatsapp_unconfigured ?? 0) > 0) {
          warnings.push("Guardian Dashboard alerted; WhatsApp alerts are not configured on this server.");
        }
      }
      if (warnings.length > 0) {
        setDeliveryWarning(warnings.join(" "));
      }
      setNotice("SOS activated. Guardian Dashboard has been updated.");
      await loadSOSData();
    } catch (err) {
      const next = enqueueSOSAction({ kind: "CREATE_SOS", payload });
      setQueuedActions(next);
      setError(
        err instanceof ApiError
          ? `${err.message} (Queued locally for retry)`
          : "Network error. Queued — waiting for connection (not yet delivered)."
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
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="flex-1 px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-2xl">
          {authLoading ? (
            <div className="abhaya-card rounded-2xl p-6 space-y-4">
              <Skeleton className="h-8 w-52" label="Loading SOS controls" />
              <Skeleton className="h-28 w-full" label="Loading SOS status" />
            </div>
          ) : !user ? (
            <section className="abhaya-card rounded-2xl p-8 text-center">
              <div
                className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full"
                style={{ background: "var(--color-emergency-tint)" }}
              >
                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="var(--color-emergency)" strokeWidth={1.75} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <h1 className="text-2xl font-extrabold" style={{ color: "var(--color-forest-ink)" }}>Live SOS & Tracker</h1>
              <p className="mt-2 text-sm" style={{ color: "var(--color-forest-ink-muted)" }}>
                Sign in to activate SOS alerts and broadcast live location to your trusted guardians.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Link href="/login" className="btn btn-primary px-6">Sign in</Link>
                <Link href="/register" className="btn btn-outline px-6">Create account</Link>
              </div>
            </section>
          ) : (
            <div className="space-y-5">
              {/* SOS control card */}
              <section
                className="rounded-2xl p-6 sm:p-8"
                style={{
                  background: activeSOS ? "var(--color-emergency-tint)" : "var(--color-white)",
                  border: activeSOS ? "2px solid var(--color-emergency)" : "1px solid var(--color-stone-border)",
                  boxShadow: activeSOS ? "var(--shadow-emergency), var(--shadow-md)" : "var(--shadow-sm)",
                  transition: "all 0.3s ease",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-2xl font-extrabold" style={{ color: "var(--color-forest-ink)" }}>
                    Live SOS &amp; Distress Tracker
                  </h1>
                  {queuedCount > 0 && (
                    <span
                      className="rounded-full px-3 py-1 text-xs font-bold"
                      style={{ background: "var(--color-warning-tint)", color: "var(--color-warning)" }}
                    >
                      {queuedCount} offline update(s) queued
                    </span>
                  )}
                </div>

                {error && <div role="alert" className="alert-error mt-4">{error}</div>}
                {!isOnline && (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"
                  >
                    You are currently offline. No SOS alert or live location can reach guardians until internet connectivity returns.
                  </div>
                )}
                {deliveryWarning && (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
                  >
                    {deliveryWarning}
                  </div>
                )}
                {notice && <div role="status" className="alert-success mt-4">{notice}</div>}

                {queuedActions.length > 0 && (
                  <div
                    role="region"
                    aria-label="Queued offline SOS actions"
                    className="mt-4 rounded-xl border border-amber-300 bg-amber-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-amber-950">
                        Queued — waiting for connection (not yet delivered)
                      </p>
                      {queuedActions.some((item) => item.status === "failed") && isOnline && accessToken && (
                        <button
                          type="button"
                          onClick={async () => {
                            retryFailedSOSActions();
                            const res = await flushQueuedSOSActions(accessToken);
                            setQueuedActions(res.remaining);
                            if (res.synced > 0) {
                              setNotice(`Synced ${res.synced} offline SOS update(s).`);
                              await loadSOSData();
                            }
                          }}
                          className="rounded-md bg-amber-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-800"
                        >
                          Retry failed
                        </button>
                      )}
                    </div>
                    <ul className="mt-2.5 space-y-2">
                      {queuedActions.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[var(--color-forest-ink)]">
                              {item.kind === "CREATE_SOS" ? "Emergency SOS" : "Location update"}
                            </span>
                            <span className="ml-2 text-[var(--color-forest-ink-muted)]">
                              {new Date(item.queued_at).toLocaleTimeString()}
                            </span>
                            {item.status === "failed" && (
                              <span className="ml-2 font-semibold text-red-700">
                                Failed{item.last_error ? `: ${item.last_error}` : ""}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = cancelQueuedSOSAction(item.id);
                              setQueuedActions(next);
                              setNotice("Queued offline action cancelled.");
                            }}
                            className="min-h-[32px] rounded-md border border-[var(--color-stone-border)] px-2.5 py-1 font-semibold text-[var(--color-forest-ink)] hover:bg-neutral-100"
                          >
                            Cancel
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {loading && !activeSOS ? (
                  <div className="mt-6"><Skeleton className="h-24 w-full" label="Checking active SOS" /></div>
                ) : activeSOS ? (
                  <div className="mt-6">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full abhaya-sos-ring"
                        style={{ background: "var(--color-emergency)" }}
                      />
                      <p className="text-sm font-extrabold uppercase tracking-wide" style={{ color: "var(--color-emergency)" }}>
                        SOS Active â€” Broadcasting Live Location
                      </p>
                    </div>
                    <p className="mt-2 text-sm" style={{ color: "var(--color-forest-ink)" }}>
                      Started at {new Date(activeSOS.started_at).toLocaleString()}
                      {activeSOS.battery_level !== null ? ` Â· Battery: ${activeSOS.battery_level}%` : ""}
                    </p>
                    {activeSOS.latest_location && (
                      <p className="mt-1 text-xs" style={{ color: "var(--color-forest-ink-muted)" }}>
                        Last coordinates: {activeSOS.latest_location.latitude.toFixed(5)},{" "}
                        {activeSOS.latest_location.longitude.toFixed(5)}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleCancelSOS()}
                      className="btn mt-6 px-7 py-3"
                      style={{
                        background: "var(--color-forest-ink)",
                        color: "white",
                        minHeight: "52px",
                        fontSize: "1rem",
                      }}
                    >
                      {submitting ? "Cancellingâ€¦" : "âœ“ I am Safe â€” Cancel SOS"}
                    </button>
                  </div>
                ) : (
                  <div className="mt-6 space-y-4">
                    <div>
                      <label
                        htmlFor="sos-notes"
                        className="block text-sm font-semibold mb-1.5"
                        style={{ color: "var(--color-forest-ink)" }}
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
                        className="w-full min-h-[44px] rounded-lg px-3.5 py-2.5 text-base"
                        style={{ border: "1px solid var(--color-stone-border)" }}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleTriggerSOS()}
                      className="btn btn-emergency w-full sm:w-auto px-10 py-4"
                      style={{ minHeight: "56px", fontSize: "1.0625rem", borderRadius: "14px" }}
                    >
                      {submitting ? "Activating SOSâ€¦" : "âš¡ Activate Emergency SOS"}
                    </button>
                    <p className="text-xs" style={{ color: "var(--color-forest-ink-muted)" }}>
                      Tapping this button sends a real SOS alert to your accepted guardians. No alert
                      or live location can reach guardians without internet connectivity, and
                      mobile/desktop browsers limit background execution when the tab is closed. For
                      immediate life-threatening emergencies, call{" "}
                      <strong style={{ color: "var(--color-forest-ink)" }}>112</strong>.
                    </p>
                  </div>
                )}
              </section>

              {/* History */}
              <section className="abhaya-card rounded-2xl p-6">
                <h2 className="text-lg font-bold" style={{ color: "var(--color-forest-ink)" }}>
                  Emergency Event History
                </h2>
                {loading && history.length === 0 ? (
                  <div className="mt-4 space-y-2">
                    <Skeleton className="h-12 w-full" label="Loading SOS history" />
                    <Skeleton className="h-12 w-full" label="Loading SOS history" />
                  </div>
                ) : history.length > 0 ? (
                  <ul className="mt-4 divide-y" style={{ borderColor: "var(--color-sand-divider)" }}>
                    {history.map((ev) => (
                      <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                        <div>
                          <p className="text-sm font-semibold" style={{ color: "var(--color-forest-ink)" }}>
                            {ev.trigger_type} SOS
                            <span
                              className="ml-2 rounded-full px-2 py-0.5 text-[0.65rem] font-bold uppercase"
                              style={{
                                background: ev.status === "ACTIVE" ? "var(--color-emergency-tint)" : "var(--color-sage-tint)",
                                color: ev.status === "ACTIVE" ? "var(--color-emergency)" : "var(--color-success)",
                              }}
                            >
                              {ev.status}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs" style={{ color: "var(--color-forest-ink-muted)" }}>
                            {new Date(ev.started_at).toLocaleString()}
                            {ev.notes ? ` â€” ${ev.notes}` : ""}
                          </p>
                        </div>
                        {ev.battery_level !== null && (
                          <span className="text-xs font-medium" style={{ color: "var(--color-forest-ink-muted)" }}>
                            ðŸ”‹ {ev.battery_level}%
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mt-6 flex flex-col items-center gap-2 py-4 text-center">
                    <svg className="h-10 w-10 opacity-30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                    </svg>
                    <p className="text-sm" style={{ color: "var(--color-forest-ink-muted)" }}>
                      No emergency events recorded. Stay safe.
                    </p>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}