"use client";

import React, { useEffect, useRef, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, ZoomControl } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { getTimeLeft, formatCountdown } from "@/lib/retentionPolicy";
import GoldenHourSimulator from "@/components/GoldenHourSimulator";

// Removed custom Leaflet patches. React-Leaflet handles map lifecycle correctly in StrictMode.
// The patches caused side‑effects leading to "Map container is being reused by another instance" errors.
// We rely on proper cleanup via react‑leaflet and provide a unique key to force remount when needed.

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

const createCriticalSurveillanceIcon = () =>
  L.divIcon({
    className: "custom-div-icon",
    html: `<div style="position:relative; width:36px; height:36px; display:flex; align-items:center; justify-content:center;">
      <div style="position:absolute; width:36px; height:36px; background:rgba(239,68,68,0.5); border-radius:50%; animation:ping 1.2s infinite;"></div>
      <div style="position:relative; width:28px; height:28px; background:#ef4444; border:3px solid #ffffff; border-radius:50%; box-shadow:0 0 20px rgba(239,68,68,1); display:flex; align-items:center; justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
      </div>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });

const createWarningSurveillanceIcon = () =>
  L.divIcon({
    className: "custom-div-icon",
    html: `<div style="position:relative; width:34px; height:34px; display:flex; align-items:center; justify-content:center;">
      <div style="position:relative; width:27px; height:27px; background:#f59e0b; border:2.5px solid #ffffff; border-radius:50%; box-shadow:0 0 16px rgba(245,158,11,1); display:flex; align-items:center; justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
      </div>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -17],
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

// ─── Live Countdown Badge ───────────────────────────────────────────────────
function CountdownBadge({ expiresAt, urgency }) {
  const [timeLeft, setTimeLeft] = React.useState(() => getTimeLeft(expiresAt));

  React.useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => {
      setTimeLeft(getTimeLeft(expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  let badgeColor = "bg-emerald-600 text-white";
  let icon = "🟢 SAFE";
  if (urgency === "CRITICAL" || timeLeft.hours <= 24) {
    badgeColor = "bg-red-600 text-white animate-pulse shadow-[0_0_12px_rgba(239,68,68,0.9)]";
    icon = "🔴 CRITICAL";
  } else if (urgency === "WARNING" || timeLeft.hours <= 72) {
    badgeColor = "bg-amber-600 text-white shadow-md";
    icon = "🟠 URGENT";
  }

  return (
    <div className="mt-3 pt-2.5 border-t-2 border-slate-200">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-black text-slate-700 uppercase tracking-tight">DVR RETENTION LOOP</span>
        <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-black uppercase ${badgeColor}`}>
          {icon}
        </span>
      </div>
      <div className="bg-slate-950 text-emerald-300 font-mono text-sm sm:text-base font-black py-2 px-3 rounded-lg text-center border-2 border-emerald-500/40 tracking-wider shadow-inner">
        ⏱ {formatCountdown(timeLeft)}
      </div>
    </div>
  );
}

// ─── HeatmapLayer ─────────────────────────────────────────────────────────────
function HeatmapLayer({ points = [] }) {
  const map = useMap();
  const heatRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    if (!map || typeof window === "undefined") return;

    // Safely check if map is valid and attached
    const container = map.getContainer ? map.getContainer() : null;
    if (!container || !map._panes || !map._panes.overlayPane) return;

    const sourcePoints = Array.isArray(points) ? points : [];

    const draw = () => {
      if (!isMounted) return true;
      if (!map || !map._panes || !map._panes.overlayPane) return true;

      const leaflet = window.L || L;
      const heatFactory = leaflet.heatLayer;
      if (!heatFactory) return false;

      // Remove existing layer safely
      if (heatRef.current) {
        try {
          if (map.hasLayer(heatRef.current)) {
            map.removeLayer(heatRef.current);
          }
        } catch {}
        heatRef.current = null;
      }

      const heatPoints = sourcePoints
        .filter((p) => p && p.lat != null && p.lng != null)
        .map((p) => [
          parseFloat(p.lat),
          parseFloat(p.lng),
          Math.min(Math.max(parseFloat(p.intensity ?? 0.8), 0.15), 1.0),
        ]);

      if (heatPoints.length === 0) return true;

      try {
        if (!map._panes || !map._panes.overlayPane) return true;
        const newLayer = heatFactory(heatPoints, {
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
        });
        if (isMounted && map._panes && map._panes.overlayPane) {
          newLayer.addTo(map);
          heatRef.current = newLayer;
        }
      } catch (err) {
        console.warn("[Heatmap] Draw skipped:", err.message);
      }
      return true;
    };

    if (!draw()) {
      let tries = 0;
      const poll = setInterval(() => {
        tries++;
        if (!isMounted || tries > 40 || draw()) {
          clearInterval(poll);
        }
      }, 100);
      return () => {
        isMounted = false;
        clearInterval(poll);
        if (heatRef.current && map && map._panes) {
          try {
            if (map.hasLayer(heatRef.current)) map.removeLayer(heatRef.current);
          } catch {}
          heatRef.current = null;
        }
      };
    }

    return () => {
      isMounted = false;
      if (heatRef.current && map && map._panes) {
        try {
          if (map.hasLayer(heatRef.current)) map.removeLayer(heatRef.current);
        } catch {}
        heatRef.current = null;
      }
    };
  }, [map, points]);

  return null;
}

// ─── MapUpdater ───────────────────────────────────────────────────────────────
function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && map && map._panes) {
      try {
        map.setView(center, map.getZoom());
      } catch {}
    }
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
  center = [19.228825, 72.854118],
  markers = [],
  hotspots = [],
  goldenHourProps = {},
  onGenerateLetter = () => {},
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const cLat = parseFloat(center[0] || 19.2045);
  const cLng = parseFloat(center[1] || 72.871);

  const combinedMarkers = useMemo(() => {
    return Array.isArray(markers) ? markers.filter((m) => m && m.lat != null && m.lng != null) : [];
  }, [markers]);

  if (!mounted) {
    return (
      <div className="relative group/map rounded-xl overflow-hidden border border-white/10 shadow-2xl h-full flex-1 flex flex-col min-h-[580px] bg-slate-900/60 items-center justify-center text-slate-500 font-mono text-xs">
        <div className="w-8 h-8 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-2" />
        <span>Synchronizing Tactical Intelligence Map...</span>
      </div>
    );
  }

  return (
    <div className="relative group/map rounded-xl overflow-hidden border border-white/10 shadow-2xl h-full flex-1 flex flex-col min-h-[580px]">
      <div className="map-sweep" aria-hidden="true" />
      <MapContainer
        center={[cLat, cLng]}
        zoom={13}
        scrollWheelZoom={false}
        zoomControl={false}
        style={{ height: "100%", minHeight: "580px", width: "100%" }}
        className="z-0 flex-1"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <ZoomControl position="bottomleft" />

        <HeatmapLayer points={hotspots} />
        <MapUpdater center={[cLat, cLng]} />

        {/* Golden Hour Radius Simulation Overlay */}
        <GoldenHourSimulator
          crimeScene={{ lat: cLat, lng: cLng }}
          mode={goldenHourProps?.mode || "vehicle"}
          sliderMinutes={goldenHourProps?.sliderMinutes || 10}
          comparisonActive={goldenHourProps?.comparisonActive || false}
        />

        {/* Tactical Surveillance & Police Pins */}
        {combinedMarkers.map((marker, idx) => {
          const isPolice = marker.type === "Police Station" || marker.type === "police";
          const isHospital = marker.type === "Hospital Node" || marker.type === "hospital";
          let icon;
          if (isPolice) {
            icon = createPoliceIcon();
          } else if (isHospital) {
            icon = createHospitalIcon();
          } else if (marker.urgency === "CRITICAL" || (marker.hoursLeft != null && marker.hoursLeft <= 24)) {
            icon = createCriticalSurveillanceIcon();
          } else if (marker.urgency === "WARNING" || (marker.hoursLeft != null && marker.hoursLeft <= 72)) {
            icon = createWarningSurveillanceIcon();
          } else {
            icon = createSurveillanceIcon();
          }

          const mLat = parseFloat(marker.lat);
          const mLng = parseFloat(marker.lng);

          if (isNaN(mLat) || isNaN(mLng)) return null;

          if (Math.abs(mLat - cLat) < 0.0001 && Math.abs(mLng - cLng) < 0.0001) {
            return null;
          }

          return (
            <Marker
              key={`${marker.name || "node"}-${idx}`}
              position={[mLat, mLng]}
              icon={icon}
              zIndexOffset={isPolice ? 750 : isHospital ? 600 : marker.urgency === "CRITICAL" ? 900 : 500}
            >
              <Popup>
                <div className="text-sm p-1.5 min-w-[220px]">
                  <p className="font-extrabold text-slate-900 text-base mb-1 leading-snug">{marker.name}</p>
                  <span
                    className={`inline-block px-2.5 py-1 rounded-md text-xs font-black uppercase tracking-wide text-white shadow-sm ${
                      isPolice
                        ? "bg-amber-600"
                        : isHospital
                        ? "bg-emerald-600"
                        : marker.urgency === "CRITICAL"
                        ? "bg-red-600 animate-pulse"
                        : marker.urgency === "WARNING"
                        ? "bg-amber-600"
                        : "bg-blue-600"
                    }`}
                  >
                    {isPolice ? "Police Station" : isHospital ? "Hospital Node" : marker.type || "Surveillance Node"}
                  </span>
                  {marker.distance_meters && (
                    <p className="text-xs text-emerald-700 font-extrabold mt-2 flex items-center gap-1">
                      📍 {(marker.distance_meters / 1000).toFixed(2)} km from crime scene
                    </p>
                  )}
                  {!isPolice && !isHospital && marker.expiresAt && (
                    <CountdownBadge expiresAt={marker.expiresAt} urgency={marker.urgency} />
                  )}
                  {!isPolice && !isHospital && (
                    <button
                      onClick={() => onGenerateLetter(marker.name)}
                      className="mt-3 w-full block text-center bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase py-2.5 px-4 rounded-xl transition-all shadow-md border-none cursor-pointer tracking-wider"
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
        {cLat != null && cLng != null && !isNaN(cLat) && !isNaN(cLng) && (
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
