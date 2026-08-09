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

const createHospitalIcon = () =>
  L.divIcon({
    className: "custom-div-icon",
    html: `<div style="position:relative; width:32px; height:32px; display:flex; align-items:center; justify-content:center;">
      <div style="position:relative; width:26px; height:26px; background:#10b981; border:2.5px solid #ffffff; border-radius:50%; box-shadow:0 0 16px rgba(16,185,129,1); display:flex; align-items:center; justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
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

    const sourcePoints = Array.isArray(points) ? points : [];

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
    try {
      if (heatRef.current && map) {
        map.removeLayer(heatRef.current);
      }
    } catch (e) {
      console.warn("[Heatmap] cleanup failed:", e);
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
      { color: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]", label: "Hospital Node" },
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
  onGenerateLetter = () => {},
}) {
  const cLat = parseFloat(center[0] || 19.2045);
  const cLng = parseFloat(center[1] || 72.871);

  // Build combined markers list guaranteed to have accurate surveillance & police pins
  const combinedMarkers = useMemo(() => {
    return Array.isArray(markers) ? markers.filter((m) => m && m.lat != null && m.lng != null) : [];
  }, [markers]);

  return (
    <div className="relative group/map rounded-xl overflow-hidden border border-white/10 shadow-2xl">
      <MapContainer
        key="leaflet-crime-map"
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
          const isHospital = marker.type === "Hospital Node" || marker.type === "hospital";
          let icon;
          if (isPolice) {
            icon = createPoliceIcon();
          } else if (isHospital) {
            icon = createHospitalIcon();
          } else {
            icon = createSurveillanceIcon();
          }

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
              zIndexOffset={isPolice ? 750 : isHospital ? 600 : 500}
            >
              <Popup>
                <div className="text-xs p-1 min-w-[140px]">
                  <p className="font-black text-slate-900 text-sm mb-0.5">{marker.name}</p>
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white ${isPolice ? 'bg-amber-600' : isHospital ? 'bg-emerald-600' : 'bg-blue-600'}`}>
                    {isPolice ? 'Police Station' : isHospital ? 'Hospital Node' : 'Surveillance Node'}
                  </span>
                  {marker.distance_meters && (
                    <p className="text-[11px] text-emerald-600 font-bold mt-1.5">
                      📍 {(marker.distance_meters / 1000).toFixed(2)} km from crime scene
                    </p>
                  )}
                  {!isPolice && !isHospital && (
                    <button
                      onClick={() => onGenerateLetter(marker.name)}
                      className="mt-2.5 w-full block text-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] uppercase py-1.5 px-3 rounded-lg transition-colors border-none cursor-pointer"
                    >
                      📄 Generate CCTV Request
                    </button>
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