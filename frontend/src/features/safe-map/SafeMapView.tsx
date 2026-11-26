"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import React, { useEffect, useRef } from "react";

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

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    map.setView(center, map.getZoom());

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
      const marker = L.circleMarker([spot.latitude, spot.longitude], {
        radius: 6 + spot.severity * 1.5,
        color: "#594237",
        fillColor: spot.severity >= 4 ? "#c62828" : "#d99a3d",
        fillOpacity: 0.75,
        weight: 2,
      });
      marker.bindPopup(
        `<strong>${spot.category.replace("_", " ")}</strong><br/>Severity: ${spot.severity}/5<br/>Status: ${spot.moderation_status}`
      );
      marker.addTo(group);
    });
  }, [center, hotspots, routes, selectedRouteIndex]);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive safety hotspot and route map"
      className="h-[380px] w-full rounded-xl border border-[var(--color-stone-border)]"
    />
  );
}
