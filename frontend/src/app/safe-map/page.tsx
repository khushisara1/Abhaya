"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthContext";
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

  useEffect(() => {
    void loadNearby(Number(originLat), Number(originLng));
  }, [loadNearby, originLat, originLng]);

  async function handlePlanRoute(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoadingRoutes(true);
    try {
      const res = await apiRequest<SafeRouteResponse>("/routes/safe", {
        method: "POST",
        body: JSON.stringify({
          origin_lat: Number(originLat),
          origin_lng: Number(originLng),
          dest_lat: Number(destLat),
          dest_lng: Number(destLng),
        }),
      });
      setRoutes(res.routes);
      setHotspots(res.hotspots);
      setCoverageNote(res.data_coverage_note);
      if (res.routes.length > 0) {
        setSelectedRouteIndex(res.routes[0].route_index);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not calculate safe routes.");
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
    setError(null);
    setNotice(null);
    setSubmittingIncident(true);
    try {
      await apiRequest<HotspotMarker>(
        "/incidents",
        {
          method: "POST",
          body: JSON.stringify({
            latitude: Number(originLat),
            longitude: Number(originLng),
            category: incCategory,
            severity: incSeverity,
            description: incDescription.trim() || null,
          }),
        },
        accessToken
      );
      setIncDescription("");
      setNotice("Incident report submitted (anonymized on public map).");
      await loadNearby(Number(originLat), Number(originLng));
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
    <div className="min-h-screen flex flex-col">
      <AppHeader />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
          <h1 className="text-2xl font-bold text-[var(--color-forest-ink)]">
            Unsafe Hotspot &amp; Safe-Route Map
          </h1>
          <p className="mt-1 text-sm text-[var(--color-forest-ink-muted)]">
            Compare walking route options scored against anonymized community risk reports.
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

          <form onSubmit={handlePlanRoute} className="mt-5 grid gap-3 sm:grid-cols-5 sm:items-end">
            <div>
              <label htmlFor="o-lat" className="block text-xs font-medium text-[var(--color-forest-ink)]">
                Origin Lat
              </label>
              <input
                id="o-lat"
                type="number"
                step="any"
                required
                value={originLat}
                onChange={(e) => setOriginLat(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="o-lng" className="block text-xs font-medium text-[var(--color-forest-ink)]">
                Origin Lng
              </label>
              <input
                id="o-lng"
                type="number"
                step="any"
                required
                value={originLng}
                onChange={(e) => setOriginLng(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="d-lat" className="block text-xs font-medium text-[var(--color-forest-ink)]">
                Dest Lat
              </label>
              <input
                id="d-lat"
                type="number"
                step="any"
                required
                value={destLat}
                onChange={(e) => setDestLat(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="d-lng" className="block text-xs font-medium text-[var(--color-forest-ink)]">
                Dest Lng
              </label>
              <input
                id="d-lng"
                type="number"
                step="any"
                required
                value={destLng}
                onChange={(e) => setDestLng(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loadingRoutes}
              className="min-h-[44px] rounded-lg bg-[var(--color-amber-glow)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)] disabled:opacity-60"
            >
              {loadingRoutes ? "Scoring..." : "Find Safe Routes"}
            </button>
          </form>

          <div className="mt-5">
            <SafeMapView
              center={[Number(originLat) || 28.6139, Number(originLng) || 77.209]}
              hotspots={hotspots}
              routes={mapRoutes}
              selectedRouteIndex={selectedRouteIndex}
            />
          </div>

          {coverageNote && (
            <p className="mt-3 text-xs text-[var(--color-forest-ink-muted)]">{coverageNote}</p>
          )}

          {routes.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {routes.map((route) => (
                <button
                  key={route.route_index}
                  type="button"
                  onClick={() => setSelectedRouteIndex(route.route_index)}
                  className={`rounded-xl border p-4 text-left ${
                    selectedRouteIndex === route.route_index
                      ? "border-[var(--color-walnut-brown)] bg-[var(--color-sage-tint)]"
                      : "border-[var(--color-stone-border)] bg-[var(--color-white)]"
                  }`}
                >
                  <p className="text-sm font-bold text-[var(--color-forest-ink)]">
                    Route #{route.route_index + 1} • {route.risk_level.replace("_", " ").toUpperCase()}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-forest-ink-muted)]">
                    {(route.distance_m / 1000).toFixed(2)} km • {Math.round(route.duration_s / 60)} min
                    • {route.nearby_incidents_count} nearby incident(s)
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-white)] p-6">
          <h2 className="text-lg font-semibold text-[var(--color-forest-ink)]">
            Report an Unsafe Location (at Origin Pin)
          </h2>
          {!user ? (
            <p className="mt-2 text-sm text-[var(--color-forest-ink-muted)]">
              Sign in to submit community safety reports.
            </p>
          ) : (
            <form onSubmit={handleReportIncident} className="mt-4 grid gap-3 sm:grid-cols-4 sm:items-end">
              <div>
                <label htmlFor="inc-cat" className="block text-xs font-medium text-[var(--color-forest-ink)]">
                  Category
                </label>
                <select
                  id="inc-cat"
                  value={incCategory}
                  onChange={(e) => setIncCategory(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-white px-3 text-sm"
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
                <label htmlFor="inc-sev" className="block text-xs font-medium text-[var(--color-forest-ink)]">
                  Severity (1–5)
                </label>
                <select
                  id="inc-sev"
                  value={incSeverity}
                  onChange={(e) => setIncSeverity(Number(e.target.value))}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] bg-white px-3 text-sm"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="inc-desc" className="block text-xs font-medium text-[var(--color-forest-ink)]">
                  Description (optional)
                </label>
                <input
                  id="inc-desc"
                  type="text"
                  maxLength={500}
                  value={incDescription}
                  onChange={(e) => setIncDescription(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-stone-border)] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submittingIncident}
                className="min-h-[44px] rounded-lg bg-[var(--color-sage-green)] px-4 py-2 text-sm font-semibold text-[var(--color-forest-ink)] disabled:opacity-60"
              >
                {submittingIncident ? "Submitting..." : "Submit Report"}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
