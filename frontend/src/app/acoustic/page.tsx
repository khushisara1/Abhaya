"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import {
  OnDeviceAcousticMonitor,
  type AcousticTelemetry,
} from "@/features/acoustic-detector/audioEngine";
import { enqueueSOSAction } from "@/features/sos/offlineQueue";
import { ApiError, apiRequest } from "@/services/api";
import type { SOSEvent } from "@/types/sos";

export default function AcousticDetectorPage() {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const monitorRef = useRef<OnDeviceAcousticMonitor | null>(null);

  const [consentChecked, setConsentChecked] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [threshold, setThreshold] = useState(0.75);
  const [graceSeconds, setGraceSeconds] = useState(10);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [telemetry, setTelemetry] = useState<AcousticTelemetry>({
    confidence: 0,
    rms: 0,
    consecutiveHits: 0,
    source: "tfjs-baseline",
  });
  const [suspendedNotice, setSuspendedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const dispatchAcousticSOS = useCallback(async () => {
    if (!accessToken) return;
    setStatusMessage("Dispatching automatic ACOUSTIC SOS...");
    const payload = {
      trigger_type: "ACOUSTIC",
      notes: "Triggered by on-device acoustic distress monitor (uncancelled countdown).",
    };

    if (!navigator.onLine) {
      enqueueSOSAction({ kind: "CREATE_SOS", payload });
      setStatusMessage("Offline: Acoustic SOS queued locally and will sync when online.");
      return;
    }

    try {
      await apiRequest<SOSEvent>(
        "/sos",
        { method: "POST", body: JSON.stringify(payload) },
        accessToken
      );
      setStatusMessage("Automatic ACOUSTIC SOS activated and guardians notified.");
    } catch (err) {
      enqueueSOSAction({ kind: "CREATE_SOS", payload });
      setError(
        err instanceof ApiError
          ? `${err.message} (Queued locally)`
          : "Network error — Acoustic SOS queued locally."
      );
    }
  }, [accessToken]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      void dispatchAcousticSOS();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, dispatchAcousticSOS]);

  useEffect(() => {
    return () => {
      monitorRef.current?.stop();
    };
  }, []);

  function startGraceCountdown() {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([250, 100, 250]);
    }
    setCountdown((prev) => (prev === null ? graceSeconds : prev));
  }

  async function handleStartMonitoring() {
    if (!consentChecked) return;
    setError(null);
    setStatusMessage(null);
    setSuspendedNotice(false);

    const monitor = new OnDeviceAcousticMonitor();
    monitorRef.current = monitor;
    setMonitoring(true);

    await monitor.start({
      threshold,
      requiredConsecutiveHits: 3,
      onTelemetry: (data) => {
        setSuspendedNotice(false);
        setTelemetry(data);
      },
      onDistressDetected: () => {
        startGraceCountdown();
      },
      onBackgroundSuspended: () => {
        setSuspendedNotice(true);
      },
      onError: (msg) => {
        setMonitoring(false);
        setError(msg);
      },
    });
  }

  function handleStopMonitoring() {
    monitorRef.current?.stop();
    setMonitoring(false);
    setStatusMessage("On-device acoustic monitoring stopped.");
  }

  function handleCancelCountdown() {
    setCountdown(null);
    setStatusMessage("Alert cancelled — marked as safe (no SOS dispatched).");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        {authLoading ? (
          <div className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 space-y-4">
            <Skeleton className="h-8 w-64" label="Loading acoustic detector" />
            <Skeleton className="h-32 w-full" label="Loading consent disclosures" />
          </div>
        ) : !user ? (
          <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
              AI Acoustic Distress Detector
            </h1>
            <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to enable opt-in on-device acoustic monitoring.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)]"
            >
              Sign in
            </Link>
          </section>
        ) : (
          <div className="space-y-6">
            {countdown !== null && (
              <section
                role="alertdialog"
                aria-labelledby="countdown-heading"
                className="rounded-xl border-2 border-[var(--color-emergency)] bg-[#fdf3f2] p-6"
              >
                <h2
                  id="countdown-heading"
                  className="text-xl font-bold text-[var(--color-emergency)]"
                >
                  Potential Distress Detected — Sending SOS in {countdown}s
                </h2>
                <p className="mt-1 text-sm text-[var(--color-forest-ink)]">
                  If this was a false positive (loud music, laughter, or ambient noise), cancel
                  below before the timer reaches zero.
                </p>
                <button
                  type="button"
                  onClick={handleCancelCountdown}
                  className="mt-4 min-h-[48px] rounded-lg bg-[var(--color-forest-ink)] px-6 py-2 text-sm font-bold text-white"
                >
                  I am Safe — Cancel Alert
                </button>
              </section>
            )}

            <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6 sm:p-8">
              <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
                On-Device AI Acoustic Distress Detector
              </h1>
              <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
                All audio is processed strictly on your device using Web Audio API and
                TensorFlow.js. Raw microphone audio is never uploaded or stored on servers.
              </p>

              <div className="mt-4 rounded-xl border border-[var(--color-warning)] bg-[#fff8ed] p-4 text-sm text-[var(--color-forest-ink)]">
                <p className="font-semibold text-[var(--color-warning)]">
                  Important Browser &amp; Device Limitations
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-[var(--color-forest-ink-muted)]">
                  <li>
                    Browsers and PWAs cannot guarantee continuous microphone access when the screen
                    locks or the tab is moved to the background.
                  </li>
                  <li>
                    Continuous inference increases battery usage and is an assistive layer, not a
                    100% guarantee of distress detection.
                  </li>
                </ul>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[var(--color-error)] bg-[#fdf3f2] px-4 py-3 text-sm text-[var(--color-error)]"
                >
                  {error}
                </div>
              )}
              {suspendedNotice && (
                <div
                  role="status"
                  className="mt-4 rounded-lg border border-[var(--color-warning)] bg-[#fff8ed] px-4 py-3 text-sm text-[var(--color-warning)]"
                >
                  Browser suspended or backgrounded audio capture. Keep ABHAYA open in the
                  foreground for active acoustic monitoring.
                </div>
              )}
              {statusMessage && (
                <div
                  role="status"
                  className="mt-4 rounded-lg border border-[var(--color-success)] bg-[var(--color-sage-tint)] px-4 py-3 text-sm text-[var(--color-forest-ink)]"
                >
                  {statusMessage}
                </div>
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="threshold-range"
                    className="block text-sm font-medium text-[var(--color-forest-ink)]"
                  >
                    Detection threshold: {Math.round(threshold * 100)}%
                  </label>
                  <input
                    id="threshold-range"
                    type="range"
                    min={0.5}
                    max={0.95}
                    step={0.05}
                    value={threshold}
                    disabled={monitoring}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="mt-2 w-full"
                  />
                </div>
                <div>
                  <label
                    htmlFor="grace-select"
                    className="block text-sm font-medium text-[var(--color-forest-ink)]"
                  >
                    Pre-SOS cancellation window
                  </label>
                  <select
                    id="grace-select"
                    value={graceSeconds}
                    disabled={monitoring}
                    onChange={(e) => setGraceSeconds(Number(e.target.value))}
                    className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-[var(--color-white)] px-3 py-2 text-sm text-[var(--color-forest-ink)]"
                  >
                    <option value={5}>5 seconds</option>
                    <option value={10}>10 seconds (Recommended)</option>
                    <option value={15}>15 seconds</option>
                  </select>
                </div>
              </div>

              <label className="mt-5 flex min-h-[44px] items-start gap-3 text-sm text-[var(--color-forest-ink)]">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  disabled={monitoring}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-1 h-4 w-4"
                />
                <span>
                  I explicitly consent to on-device microphone analysis while this page is active,
                  and I understand the browser background and accuracy limitations above.
                </span>
              </label>

              <div className="mt-5 flex flex-wrap gap-3">
                {!monitoring ? (
                  <button
                    type="button"
                    disabled={!consentChecked}
                    onClick={() => void handleStartMonitoring()}
                    className="min-h-[44px] rounded-lg bg-[var(--color-sage-green)] px-5 py-2 text-sm font-semibold text-[var(--color-forest-ink)] disabled:opacity-50"
                  >
                    Start On-Device Monitoring
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopMonitoring}
                    className="min-h-[44px] rounded-lg bg-[var(--color-walnut-brown)] px-5 py-2 text-sm font-semibold text-white"
                  >
                    Stop Monitoring
                  </button>
                )}

                <button
                  type="button"
                  onClick={startGraceCountdown}
                  className="min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)] hover:bg-[var(--color-muted-beige)]"
                >
                  Test Countdown Flow
                </button>
              </div>

              <div className="mt-6 rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-muted-beige)] p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-forest-ink)]">
                  <span>On-Device Distress Confidence ({telemetry.source})</span>
                  <span>{Math.round(telemetry.confidence * 100)}%</span>
                </div>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[var(--color-white)]">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.round(telemetry.confidence * 100)}%`,
                      backgroundColor:
                        telemetry.confidence >= threshold
                          ? "var(--color-emergency)"
                          : "var(--color-sage-green)",
                    }}
                  />
                </div>
                <p className="mt-2 text-xs text-[var(--color-forest-ink-muted)]">
                  Consecutive threshold hits: {telemetry.consecutiveHits} / 3 • Audio RMS:{" "}
                  {telemetry.rms.toFixed(3)}
                </p>
              </div>
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
