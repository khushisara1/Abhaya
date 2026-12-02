"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Footer } from "@/components/Footer";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
import { parseCoordinatePair } from "@/features/safe-map/mapHelpers";
import type { HotspotMarker, MapRouteLine } from "@/features/safe-map/SafeMapView";
import { ApiError, apiRequest } from "@/services/api";

const SafeMapView = dynamic(() => import("@/features/safe-map/SafeMapView"), {
  ssr: false,
  loading: () => (
    <div className="space-y-2">
      <Skeleton className="h-[380px] w-full" label="Loading safety map" />
      <p className="text-xs text-[var(--color-forest-ink-muted)]">Loading safety map...</p>
    </div>
  ),
});

interface RouteOption {
  route_index: number;
  provider: string;
  distance_m: number;
  duration_s: number;
  risk_score: number;
  risk_level: string;
  nearby_incidents_count: number;
  verified_incidents_count?: number;
  unverified_incidents_count?: number;
  coordinates: [number, number][];
}

interface SafeRouteResponse {
  routes: RouteOption[];
  hotspots: HotspotMarker[];
  data_coverage_note: string;
}

export default function SafeMapPage() {
  const { user, accessToken } = useAuth();
  const [originLat, setOriginLat] = useState("28.6139");
  const [originLng, setOriginLng] = useState("77.2090");
  const [destLat, setDestLat] = useState("28.6289");
  const [destLng, setDestLng] = useState("77.2190");

  const [hotspots, setHotspots] = useState<HotspotMarker[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [coverageNote, setCoverageNote] = useState<string | null>(null);
  const [loadingRoutes, setLoadingRoutes] = useState(false);

  const [incCategory, setIncCategory] = useState("poor_lighting");
  const [incSeverity, setIncSeverity] = useState(3);
  const [incDescription, setIncDescription] = useState("");
  const [submittingIncident, setSubmittingIncident] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadNearby = useCallback(async (lat: number, lng: number) => {
    try {
      const res = await apiRequest<HotspotMarker[]>(
        `/incidents/nearby?lat=${lat}&lng=${lng}&radius_m=5000`
      );
      setHotspots(res);
    } catch {
      // non-fatal on initial load
    }
  }, []);

  const validOrigin = useMemo(
    () => parseCoordinatePair(originLat, originLng),
    [originLat, originLng]
  );

  const mapCenter = useMemo<[number, number]>(
    () => validOrigin ?? [28.6139, 77.209],
    [validOrigin]
  );

  useEffect(() => {
    if (!validOrigin) return;
    const [lat, lng] = validOrigin;
    const timer = window.setTimeout(() => {
      void loadNearby(lat, lng);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [loadNearby, validOrigin]);

  async function handlePlanRoute(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const origin = parseCoordinatePair(originLat, originLng);
    const dest = parseCoordinatePair(destLat, destLng);
    if (!origin || !dest) {
      setError("Enter valid finite coordinates (latitude -90..90, longitude -180..180).");
      return;
    }

    setLoadingRoutes(true);
    try {
      const res = await apiRequest<SafeRouteResponse>("/routes/safe", {
        method: "POST",
        body: JSON.stringify({
          origin_lat: origin[0],
          origin_lng: origin[1],
          dest_lat: dest[0],
          dest_lng: dest[1],
        }),
      });
      setRoutes(res.routes);
      setHotspots(res.hotspots);
      setCoverageNote(res.data_coverage_note);
      if (res.routes.length > 0) {
        setSelectedRouteIndex(res.routes[0].route_index);
      }
    } catch (err) {
      setRoutes([]);
      setCoverageNote(null);
      setError(
        err instanceof ApiError
          ? err.message
          : "Walking route provider is currently unavailable. Please try again shortly."
      );
    } finally {
      setLoadingRoutes(false);
    }
  }

  async function handleReportIncident(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) {
      setError("Sign in to submit an unsafe location report.");
      return;
    }
    const origin = parseCoordinatePair(originLat, originLng);
    if (!origin) {
      setError("Enter valid origin coordinates before submitting an incident report.");
      return;
    }
    setError(null);
    setNotice(null);
    setSubmittingIncident(true);
    try {
      await apiRequest<HotspotMarker>(
        "/incidents",
        {
          method: "POST",
          body: JSON.stringify({
            latitude: origin[0],
            longitude: origin[1],
            category: incCategory,
            severity: incSeverity,
            description: incDescription.trim() || null,
          }),
        },
        accessToken
      );
      setIncDescription("");
      setNotice(
        "Incident report submitted as Unverified (pending moderation) and anonymized on the public map."
      );
      await loadNearby(origin[0], origin[1]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit report.");
    } finally {
      setSubmittingIncident(false);
    }
  }

  const mapRoutes: MapRouteLine[] = routes.map((r) => ({
    route_index: r.route_index,
    risk_level: r.risk_level,
    coordinates: r.coordinates,
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        <section className="abhaya-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b pb-4" style={{ borderColor: "var(--color-sand-divider)" }}>
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ background: "var(--color-success-tint)", color: "var(--color-success)" }}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
              </svg>
            </span>
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--color-forest-ink)]">
                Unsafe Hotspot &amp; Safe-Route Map
              </h1>
              <p className="text-xs text-[var(--color-forest-ink-muted)]">
                Compare walking route options scored against anonymized community risk reports.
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

          <form onSubmit={handlePlanRoute} className="mt-6 grid gap-3 sm:grid-cols-5 sm:items-end">
            <div>
              <label htmlFor="o-lat" className="block text-xs font-bold mb-1 text-[var(--color-forest-ink)]">
                Origin Latitude
              </label>
              <input
                id="o-lat"
                type="number"
                step="any"
                required
                value={originLat}
                onChange={(e) => setOriginLat(e.target.value)}
                className="w-full min-h-[44px] rounded-lg px-3 py-2 text-sm border border-[var(--color-stone-border)]"
              />
            </div>
            <div>
              <label htmlFor="o-lng" className="block text-xs font-bold mb-1 text-[var(--color-forest-ink)]">
                Origin Longitude
              </label>
              <input
                id="o-lng"
                type="number"
                step="any"
                required
                value={originLng}
                onChange={(e) => setOriginLng(e.target.value)}
                className="w-full min-h-[44px] rounded-lg px-3 py-2 text-sm border border-[var(--color-stone-border)]"
              />
            </div>
            <div>
              <label htmlFor="d-lat" className="block text-xs font-bold mb-1 text-[var(--color-forest-ink)]">
                Destination Latitude
              </label>
              <input
                id="d-lat"
                type="number"
                step="any"
                required
                value={destLat}
                onChange={(e) => setDestLat(e.target.value)}
                className="w-full min-h-[44px] rounded-lg px-3 py-2 text-sm border border-[var(--color-stone-border)]"
              />
            </div>
            <div>
              <label htmlFor="d-lng" className="block text-xs font-bold mb-1 text-[var(--color-forest-ink)]">
                Destination Longitude
              </label>
              <input
                id="d-lng"
                type="number"
                step="any"
                required
                value={destLng}
                onChange={(e) => setDestLng(e.target.value)}
                className="w-full min-h-[44px] rounded-lg px-3 py-2 text-sm border border-[var(--color-stone-border)]"
              />
            </div>
            <button
              type="submit"
              disabled={loadingRoutes}
              className="btn btn-amber min-h-[44px] px-4 text-xs font-bold uppercase tracking-wider"
            >
              {loadingRoutes ? "Scoring routes..." : "Find Safe Routes"}
            </button>
          </form>

          <div className="mt-6 rounded-2xl overflow-hidden border border-[var(--color-stone-border)] shadow-xs">
            <SafeMapView
              center={mapCenter}
              hotspots={hotspots}
              routes={mapRoutes}
              selectedRouteIndex={selectedRouteIndex}
            />
          </div>

          <div
            role="note"
            className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
          >
            <strong>Safety Estimate Disclaimer:</strong> Route scores are assistive estimates based
            on incomplete community reports (including <em>Unverified</em> submissions pending
            moderation) and never guarantee physical safety.
          </div>

          {coverageNote && (
            <p className="mt-2.5 text-xs text-[var(--color-forest-ink-muted)] italic">
              Coverage note: {coverageNote}
            </p>
          )}

          {routes.length > 0 && (
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {routes.map((route) => {
                const isSelected = selectedRouteIndex === route.route_index;
                const isLowRisk = route.risk_level.toLowerCase().includes("low");
                return (
                  <button
                    key={route.route_index}
                    type="button"
                    onClick={() => setSelectedRouteIndex(route.route_index)}
                    className={`rounded-xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-[var(--color-sage-green-dark)] bg-[var(--color-sage-tint)] shadow-sm"
                        : "border-[var(--color-stone-border)] bg-[var(--color-white)] hover:border-[var(--color-stone-border)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-[var(--color-forest-ink)]">
                        Route #{route.route_index + 1}
                      </p>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
                        style={{
                          background: isLowRisk ? "var(--color-success-tint)" : "var(--color-warning-tint)",
                          color: isLowRisk ? "var(--color-success)" : "var(--color-warning)",
                        }}
                      >
                        {route.risk_level.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[var(--color-forest-ink-muted)]">
                      {(route.distance_m / 1000).toFixed(2)} km • ~{Math.round(route.duration_s / 60)} min
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--color-forest-ink-muted)]">
                      {route.nearby_incidents_count} nearby report(s)
                      {(route.verified_incidents_count !== undefined ||
                        route.unverified_incidents_count !== undefined) &&
                        ` (${route.verified_incidents_count ?? 0} verified, ${route.unverified_incidents_count ?? 0} unverified)`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="abhaya-card rounded-2xl p-6">
          <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: "var(--color-sand-divider)" }}>
            <h2 className="text-lg font-bold text-[var(--color-forest-ink)]">
              Report an Unsafe Area (at Origin Pin)
            </h2>
            <span className="text-xs text-[var(--color-forest-ink-muted)]">
              Crowdsourced hazard intel
            </span>
          </div>

          {!user ? (
            <p className="mt-4 text-sm text-[var(--color-forest-ink-muted)]">
              Please sign in to submit anonymous community safety and hazard reports.
            </p>
          ) : (
            <form onSubmit={handleReportIncident} className="mt-5 grid gap-3 sm:grid-cols-4 sm:items-end">
              <div>
                <label htmlFor="inc-cat" className="block text-xs font-bold mb-1 text-[var(--color-forest-ink)]">
                  Category
                </label>
                <select
                  id="inc-cat"
                  value={incCategory}
                  onChange={(e) => setIncCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-white px-3 text-sm"
                >
                  <option value="poor_lighting">Poor Lighting</option>
                  <option value="harassment">Harassment</option>
                  <option value="stalking">Stalking</option>
                  <option value="isolated_area">Isolated Area</option>
                  <option value="theft">Theft</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="inc-sev" className="block text-xs font-bold mb-1 text-[var(--color-forest-ink)]">
                  Severity (1 = Minor, 5 = Critical)
                </label>
                <select
                  id="inc-sev"
                  value={incSeverity}
                  onChange={(e) => setIncSeverity(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-white px-3 text-sm"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "(Low)" : n === 5 ? "(Severe)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="inc-desc" className="block text-xs font-bold mb-1 text-[var(--color-forest-ink)]">
                  Description (optional)
                </label>
                <input
                  id="inc-desc"
                  type="text"
                  maxLength={500}
                  placeholder="e.g., Streetlights broken along walkway"
                  value={incDescription}
                  onChange={(e) => setIncDescription(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submittingIncident}
                className="btn btn-primary min-h-[44px] px-4 text-xs font-bold uppercase tracking-wider"
              >
                {submittingIncident ? "Submitting..." : "Submit Report"}
              </button>
            </form>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
