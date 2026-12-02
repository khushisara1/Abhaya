"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import React, { useEffect, useRef } from "react";
import { buildHotspotPopupElement } from "./mapHelpers";

export interface HotspotMarker {
  id: string;
  latitude: number;
  longitude: number;
  category: string;
  severity: number;
  moderation_status: string;
}

export interface MapRouteLine {
  route_index: number;
  risk_level: string;
  coordinates: [number, number][];
}

interface SafeMapViewProps {
  center: [number, number];
  hotspots: HotspotMarker[];
  routes: MapRouteLine[];
  selectedRouteIndex: number;
}

const ROUTE_COLORS: Record<string, string> = {
  low: "#2e7d4f",
  moderate: "#b86e00",
  high: "#c62828",
  insufficient_data: "#2b5b84",
};

export default function SafeMapView({
  center,
  hotspots,
  routes,
  selectedRouteIndex,
}: SafeMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const prevCenterRef = useRef<[number, number]>(center);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const tileUrl =
      process.env.NEXT_PUBLIC_MAP_TILE_URL ??
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const map = L.map(containerRef.current, {
      center,
      zoom: 14,
      scrollWheelZoom: true,
    });

    L.tileLayer(tileUrl, {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only update map viewport when the explicit center coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const [prevLat, prevLng] = prevCenterRef.current;
    if (prevLat !== center[0] || prevLng !== center[1]) {
      prevCenterRef.current = center;
      map.setView(center, map.getZoom());
    }
  }, [center]);

  // Re-render routes and markers without resetting the user's panned viewport
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;

    group.clearLayers();

    routes.forEach((route) => {
      const isSelected = route.route_index === selectedRouteIndex;
      const color = ROUTE_COLORS[route.risk_level] ?? "#2b5b84";
      L.polyline(route.coordinates, {
        color,
        weight: isSelected ? 6 : 3,
        opacity: isSelected ? 0.95 : 0.45,
      }).addTo(group);
    });

    hotspots.forEach((spot) => {
      const isVerified = spot.moderation_status.toUpperCase() === "VERIFIED";
      const marker = L.circleMarker([spot.latitude, spot.longitude], {
        radius: 6 + spot.severity * 1.5,
        color: isVerified ? "#594237" : "#92400e",
        fillColor: spot.severity >= 4 ? "#c62828" : "#d99a3d",
        fillOpacity: isVerified ? 0.8 : 0.5,
        weight: 2,
        dashArray: isVerified ? undefined : "4 3",
      });
      marker.bindPopup(buildHotspotPopupElement(spot));
      marker.addTo(group);
    });
  }, [hotspots, routes, selectedRouteIndex]);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive safety hotspot and route map"
      className="relative z-0 h-[380px] w-full rounded-xl border border-[var(--color-stone-border)]"
    />
  );
}
