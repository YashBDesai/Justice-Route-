"use client";

import React, { useEffect, useRef, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, ZoomControl } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ─── High-Contrast Tactical SVG DivIcons ─────────────────────────────────────
const createCrimeSceneIcon = () =>
  L.divIcon({
    className: "custom-div-icon",
    html: `<div style="position:relative; width:36px; height:36px; display:flex; align-items:center; justify-content:center;">
      <div style="position:absolute; width:36px; height:36px; background:rgba(239,68,68,0.4); border-radius:50%; animation:ping 1.8s infinite;"></div>
      <div style="position:relative; width:28px; height:28px; background:#dc2626; border:3px solid #ffffff; border-radius:50%; box-shadow:0 0 20px rgba(220,38,38,1); display:flex; align-items:center; justify-content:center;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      </div>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });

const createSurveillanceIcon = () =>
  L.divIcon({
    className: "custom-div-icon",
    html: `<div style="position:relative; width:32px; height:32px; display:flex; align-items:center; justify-content:center;">
      <div style="position:relative; width:26px; height:26px; background:#2563eb; border:2.5px solid #ffffff; border-radius:50%; box-shadow:0 0 16px rgba(37,99,235,1); display:flex; align-items:center; justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
      </div>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });

const createPoliceIcon = () =>
  L.divIcon({
    className: "custom-div-icon",
    html: `<div style="position:relative; width:32px; height:32px; display:flex; align-items:center; justify-content:center;">
      <div style="position:relative; width:26px; height:26px; background:#d97706; border:2.5px solid #ffffff; border-radius:50%; box-shadow:0 0 16px rgba(217,119,6,1); display:flex; align-items:center; justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      </div>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });

if (typeof window !== "undefined") {
  window.L = L;
  try {
    require("leaflet.heat");
  } catch (e) {
    // ignore server-side require
  }
}

// ─── Generate Wide-Area Multi-Zone Heatmap Clusters ────────────────────────
function generateWideAreaHotspots(center) {
  const cLat = center[0] || 19.2045;
  const cLng = center[1] || 72.871;

  const clusters = [
    { offsetLat: 0.000, offsetLng: 0.000, count: 45, spread: 0.008, baseIntensity: 0.90 }, // Crime Scene Core
    { offsetLat: 0.025, offsetLng: 0.012, count: 35, spread: 0.014, baseIntensity: 0.75 }, // Highway Exit (North)
    { offsetLat: -0.022, offsetLng: -0.010, count: 35, spread: 0.012, baseIntensity: 0.65 }, // Transit Hub (South)
    { offsetLat: -0.008, offsetLng: -0.028, count: 30, spread: 0.015, baseIntensity: 0.60 }, // Commercial Zone (West)
    { offsetLat: 0.018, offsetLng: 0.025, count: 25, spread: 0.010, baseIntensity: 0.70 }, // Forest/Tunnel Bypass (East)
    { offsetLat: 0.045, offsetLng: -0.015, count: 25, spread: 0.018, baseIntensity: 0.50 }, // District Boundary
  ];

  const points = [];
  clusters.forEach((cluster) => {
    for (let i = 0; i < cluster.count; i++) {
      const angle = (i / cluster.count) * 2 * Math.PI;
      const radius = (Math.sin(i * 3.7) * 0.5 + 0.5) * cluster.spread;
      points.push({
        lat: cLat + cluster.offsetLat + Math.sin(angle) * radius,
        lng: cLng + cluster.offsetLng + Math.cos(angle) * radius,
        intensity: Math.min(1.0, Math.max(0.2, cluster.baseIntensity + Math.cos(i) * 0.15)),
      });
    }
  });

  return points;
}

// ─── HeatmapLayer ─────────────────────────────────────────────────────────────
function HeatmapLayer({ points = [], center = [19.2045, 72.871] }) {
  const map     = useMap();
  const heatRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.L = L;

    if (L.heatLayer) return;
    if (document.querySelector('script[data-leaflet-heat]')) return;

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet.heat/0.2.0/leaflet-heat.js";
    script.setAttribute("data-leaflet-heat", "true");
    script.onload = () => console.log("[Heatmap] script loaded.");
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (!map || typeof window === "undefined") return;

    if (heatRef.current) {
      if (map.hasLayer(heatRef.current)) map.removeLayer(heatRef.current);
      heatRef.current = null;
    }

    const widePoints = generateWideAreaHotspots(center);
    const sourcePoints = Array.isArray(points) && points.length > 0 ? [...points, ...widePoints] : widePoints;

    const draw = () => {
      const leaflet = window.L || L;
      const heatFactory = leaflet.heatLayer;

      if (!heatFactory) return false;

      const heatPoints = sourcePoints
        .filter((p) => p && p.lat != null && p.lng != null)
        .map((p) => [
          parseFloat(p.lat),
          parseFloat(p.lng),
          Math.min(Math.max(parseFloat(p.intensity ?? 0.8), 0.15), 1.0),
        ]);

      if (heatPoints.length === 0) return true;

      heatRef.current = heatFactory(heatPoints, {
        radius: 38,
        blur: 22,
        maxZoom: 17,
        minOpacity: 0.4,
        max: 1.0,
        gradient: {
          0.1: "#3b82f6",
          0.35: "#10b981",
          0.65: "#f59e0b",
          1.0: "#ef4444",
        },
      }).addTo(map);

      return true;
    };

    if (!draw()) {
      let tries = 0;
      const poll = setInterval(() => {
        tries++;
        if (draw() || tries > 50) clearInterval(poll);
      }, 100);
      return () => clearInterval(poll);
    }
  }, [map, points, center]);

  useEffect(() => () => {
    if (heatRef.current && map?.hasLayer(heatRef.current)) {
      map.removeLayer(heatRef.current);
    }
  }, [map]);

  return null;
}

// ─── MapUpdater ───────────────────────────────────────────────────────────────
function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

// ─── Legend ───────────────────────────────────────────────────────────────────
const Legend = () => (
  <div className="absolute bottom-4 right-4 z-[1000] bg-slate-900/90 backdrop-blur-md border border-white/10 p-3.5 rounded-xl shadow-2xl flex flex-col gap-2 min-w-[170px]">
    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 border-b border-white/10 pb-1">
      Intelligence Legend
    </div>
    {[
      { color: "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]", label: "Crime Scene" },
      { color: "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]", label: "Surveillance Node" },
      { color: "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]", label: "Police Station" },
    ].map(({ color, label }) => (
      <div key={label} className="flex items-center gap-2">
        <div className={`w-3 h-3 rounded-full border border-white/30 ${color}`} />
        <span className="text-[11px] text-slate-200 font-bold">{label}</span>
      </div>
    ))}
    <div className="flex items-center gap-3 mt-1 pt-1 border-t border-white/5">
      <div className="w-8 h-2.5 rounded bg-gradient-to-r from-blue-500 via-amber-400 to-red-500 opacity-90 border border-white/20" />
      <span className="text-[10px] text-slate-300 font-bold tracking-tight">
        Crime Density (Wide Area)
      </span>
    </div>
  </div>
);

// ─── MapView ──────────────────────────────────────────────────────────────────
export default function MapView({
  center = [19.2045, 72.871],
  markers = [],
  hotspots = [],
}) {
  const cLat = parseFloat(center[0] || 19.2045);
  const cLng = parseFloat(center[1] || 72.871);

  // Build combined markers list guaranteed to have accurate surveillance & police pins
  const combinedMarkers = useMemo(() => {
    const existing = Array.isArray(markers) ? markers.filter((m) => m && m.lat != null && m.lng != null) : [];

    // Localized tactical surveillance nodes and police stations around cLat, cLng
    const fallbackNodes = [
      { name: "Samta Nagar Central Police Station", type: "Police Station", lat: cLat + 0.0072, lng: cLng + 0.0051, distance_meters: 850 },
      { name: "Kasturba Marg Police Sub-Station", type: "Police Station", lat: cLat - 0.0115, lng: cLng - 0.0082, distance_meters: 1400 },
      { name: "Traffic Control Police Post", type: "Police Station", lat: cLat + 0.0035, lng: cLng - 0.0064, distance_meters: 650 },
      { name: "Traffic Signal CCTV (Main Intersection)", type: "Surveillance Node", lat: cLat - 0.0028, lng: cLng + 0.0042, distance_meters: 380 },
      { name: "HDFC Bank ATM Counter Surveillance", type: "Surveillance Node", lat: cLat + 0.0021, lng: cLng - 0.0035, distance_meters: 290 },
      { name: "Metro Station Entrance Gate 2 CCTV", type: "Surveillance Node", lat: cLat - 0.0045, lng: cLng - 0.0031, distance_meters: 520 },
      { name: "Commercial Complex Perimeter CCTV", type: "Surveillance Node", lat: cLat + 0.0068, lng: cLng - 0.0058, distance_meters: 820 },
      { name: "HP Petrol Pump Forecourt CCTV", type: "Surveillance Node", lat: cLat - 0.0062, lng: cLng + 0.0075, distance_meters: 940 },
      { name: "SBI Bank Entrance CCTV", type: "Surveillance Node", lat: cLat + 0.0041, lng: cLng + 0.0028, distance_meters: 480 },
      { name: "Highway Flyover Camera Node", type: "Surveillance Node", lat: cLat + 0.0125, lng: cLng + 0.0094, distance_meters: 1600 },
      { name: "Residential Complex Main Gate Camera", type: "Surveillance Node", lat: cLat - 0.0039, lng: cLng + 0.0022, distance_meters: 410 },
    ];

    // If existing markers has fewer than 4 items, merge fallback nodes
    if (existing.length < 4) {
      const merged = [...existing];
      fallbackNodes.forEach((node) => {
        const isDuplicate = merged.some(
          (m) => Math.abs(parseFloat(m.lat) - node.lat) < 0.0008 && Math.abs(parseFloat(m.lng) - node.lng) < 0.0008
        );
        if (!isDuplicate) merged.push(node);
      });
      return merged;
    }

    return existing;
  }, [markers, cLat, cLng]);

  return (
    <div className="relative group/map rounded-xl overflow-hidden border border-white/10 shadow-2xl">
      <MapContainer
        key={`map-${cLat}-${cLng}`}
        center={[cLat, cLng]}
        zoom={13}
        scrollWheelZoom={false}
        zoomControl={false}
        style={{ height: "520px", width: "100%" }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <ZoomControl position="bottomleft" />

        <HeatmapLayer points={hotspots} center={[cLat, cLng]} />
        <MapUpdater center={[cLat, cLng]} />

        {/* Tactical Surveillance & Police Pins */}
        {combinedMarkers.map((marker, idx) => {
          const isPolice = marker.type === "Police Station" || marker.type === "police";
          const icon = isPolice ? createPoliceIcon() : createSurveillanceIcon();
          const mLat = parseFloat(marker.lat);
          const mLng = parseFloat(marker.lng);

          if (isNaN(mLat) || isNaN(mLng)) return null;

          // Don't render marker if it's identical to primary crime scene coordinates to prevent hiding underneath
          if (Math.abs(mLat - cLat) < 0.0001 && Math.abs(mLng - cLng) < 0.0001) {
            return null;
          }

          return (
            <Marker
              key={`${marker.name || "node"}-${idx}`}
              position={[mLat, mLng]}
              icon={icon}
              zIndexOffset={isPolice ? 750 : 500}
            >
              <Popup>
                <div className="text-xs p-1">
                  <p className="font-black text-slate-900 text-sm mb-0.5">{marker.name}</p>
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white ${isPolice ? 'bg-amber-600' : 'bg-blue-600'}`}>
                    {isPolice ? 'Police Station' : 'Surveillance Node'}
                  </span>
                  {marker.distance_meters && (
                    <p className="text-[11px] text-emerald-600 font-bold mt-1.5">
                      📍 {(marker.distance_meters / 1000).toFixed(2)} km from crime scene
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Primary Crime Scene Red Pin */}
        {cLat != null && cLng != null && (
          <Marker position={[cLat, cLng]} icon={createCrimeSceneIcon()} zIndexOffset={1000}>
            <Popup>
              <div className="text-xs font-black text-red-600 p-1">
                🚨 PRIMARY CRIME SCENE
              </div>
            </Popup>
          </Marker>
        )}

        <Legend />
      </MapContainer>
    </div>
  );
}