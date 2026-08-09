"use client";

import React, { useMemo } from "react";
import { Circle, Tooltip as LeafletTooltip } from "react-leaflet";
import {
  DISPATCH_SCENARIOS,
  computeSimulationPoint,
} from "@/utils/escapeSimulation";

export default function GoldenHourSimulator({
  crimeScene,
  mode = "vehicle",
  sliderMinutes = 10,
  comparisonActive = false,
}) {
  const singlePoint = useMemo(
    () => computeSimulationPoint(sliderMinutes, mode),
    [sliderMinutes, mode]
  );

  const immediatePoint = useMemo(
    () => computeSimulationPoint(DISPATCH_SCENARIOS.immediate.minutes, mode),
    [mode]
  );
  const delayedPoint = useMemo(
    () => computeSimulationPoint(DISPATCH_SCENARIOS.delayed.minutes, mode),
    [mode]
  );

  if (!crimeScene || crimeScene.lat == null || crimeScene.lng == null) {
    return null;
  }

  const center = [parseFloat(crimeScene.lat), parseFloat(crimeScene.lng)];
  if (isNaN(center[0]) || isNaN(center[1])) return null;

  return (
    <>
      {/* Single timeline mode */}
      {!comparisonActive && (
        <Circle
          center={center}
          radius={singlePoint.radiusMeters}
          pathOptions={{
            color: "#a855f7", // Brand purple accent
            fillColor: "#a855f7",
            fillOpacity: 0.18,
            weight: 2.5,
          }}
        >
          <LeafletTooltip direction="top" sticky>
            <div className="text-xs font-bold p-1">
              <span className="text-purple-400 font-black">T+{sliderMinutes} min Search Zone</span>
              <br />
              Radius: {(singlePoint.radiusMeters / 1000).toFixed(2)} km
              <br />
              Area: {singlePoint.areaKm2.toFixed(2)} km²
            </div>
          </LeafletTooltip>
        </Circle>
      )}

      {/* Dual scenario comparison mode */}
      {comparisonActive && (
        <>
          {/* Immediate Dispatch Circle (Green) */}
          <Circle
            center={center}
            radius={immediatePoint.radiusMeters}
            pathOptions={{
              color: DISPATCH_SCENARIOS.immediate.color,
              fillColor: DISPATCH_SCENARIOS.immediate.color,
              fillOpacity: 0.2,
              weight: 3,
            }}
          >
            <LeafletTooltip direction="top" sticky>
              <div className="text-xs font-bold p-1 text-emerald-400">
                ⚡ {DISPATCH_SCENARIOS.immediate.label} (T+{DISPATCH_SCENARIOS.immediate.minutes}m)
                <br />
                Area: {immediatePoint.areaKm2.toFixed(2)} km²
              </div>
            </LeafletTooltip>
          </Circle>

          {/* Delayed Dispatch Circle (Red Dashed) */}
          <Circle
            center={center}
            radius={delayedPoint.radiusMeters}
            pathOptions={{
              color: DISPATCH_SCENARIOS.delayed.color,
              fillColor: DISPATCH_SCENARIOS.delayed.color,
              fillOpacity: 0.12,
              weight: 2.5,
              dashArray: "6 4",
            }}
          >
            <LeafletTooltip direction="top" sticky>
              <div className="text-xs font-bold p-1 text-red-400">
                🚨 {DISPATCH_SCENARIOS.delayed.label} (T+{DISPATCH_SCENARIOS.delayed.minutes}m)
                <br />
                Area: {delayedPoint.areaKm2.toFixed(2)} km²
              </div>
            </LeafletTooltip>
          </Circle>
        </>
      )}
    </>
  );
}
