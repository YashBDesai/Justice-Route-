"use client";

import React, { useMemo } from "react";
import {
  ESCAPE_MODE_LABELS,
  DISPATCH_SCENARIOS,
  computeSimulationPoint,
  getPresetTimeline,
} from "@/utils/escapeSimulation";

export default function GoldenHourControls({
  mode,
  setMode,
  sliderMinutes,
  setSliderMinutes,
  comparisonActive,
  setComparisonActive,
  hasFIR = true,
}) {
  const singlePoint = useMemo(
    () => computeSimulationPoint(sliderMinutes, mode),
    [sliderMinutes, mode]
  );

  const t5Point = useMemo(
    () => computeSimulationPoint(5, mode),
    [mode]
  );

  const growthFactor = useMemo(() => {
    if (!t5Point.areaKm2) return "1.0";
    return (singlePoint.areaKm2 / t5Point.areaKm2).toFixed(1);
  }, [singlePoint, t5Point]);

  if (!hasFIR) {
    return (
      <div className="glass p-5 border border-indigo-500/20 bg-indigo-950/20 rounded-xl opacity-60">
        <h3 className="text-xs font-bold text-indigo-300 uppercase tracking-widest flex items-center gap-2 mb-2">
          ⏱️ Golden Hour Simulation
        </h3>
        <p className="text-xs text-slate-400 italic">
          Submit or analyze an FIR to activate live suspect escape radius calculations.
        </p>
      </div>
    );
  }

  return (
    <div className="simulator-orb glass p-5 border border-indigo-500/30 bg-indigo-950/40 rounded-xl space-y-4 shadow-xl">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <h3 className="text-xs font-bold text-indigo-300 uppercase tracking-widest flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
          ⏱️ Golden Hour Radius Simulation
        </h3>
        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 uppercase font-bold">
          LIVE MATH
        </span>
      </div>

      {/* Escape Mode Selection */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
          Suspect Mode of Escape
        </label>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(ESCAPE_MODE_LABELS).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setMode(key)}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                mode === key
                  ? "bg-indigo-600 border-indigo-400 text-white shadow-[0_0_12px_rgba(74,14,103,0.6)]"
                  : "bg-black/30 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-black/50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline Slider (only active when comparison is OFF) */}
      {!comparisonActive ? (
        <div className="space-y-2 pt-1">
          <div className="flex justify-between items-center text-xs font-bold">
            <span className="text-slate-300">Elapsed Time:</span>
            <span className="text-indigo-400 font-mono text-sm">T+{sliderMinutes} min</span>
          </div>
          <input
            type="range"
            min={5}
            max={30}
            step={5}
            value={sliderMinutes}
            onChange={(e) => setSliderMinutes(Number(e.target.value))}
            className="w-full accent-indigo-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-slate-500 px-1">
            <span>5m</span>
            <span>10m</span>
            <span>15m</span>
            <span>20m</span>
            <span>25m</span>
            <span>30m</span>
          </div>
        </div>
      ) : (
        <div className="p-3 bg-red-950/30 border border-red-500/20 rounded-lg text-xs text-slate-300 space-y-1">
          <span className="text-red-400 font-bold block">🚨 Dual-Scenario Comparison Active</span>
          <p className="text-[11px] text-slate-400">
            Comparing <span style={{ color: DISPATCH_SCENARIOS.immediate.color }} className="font-bold">{DISPATCH_SCENARIOS.immediate.label} ({DISPATCH_SCENARIOS.immediate.minutes}m)</span> vs{" "}
            <span style={{ color: DISPATCH_SCENARIOS.delayed.color }} className="font-bold">{DISPATCH_SCENARIOS.delayed.label} ({DISPATCH_SCENARIOS.delayed.minutes}m)</span>.
          </p>
        </div>
      )}

      {/* Live Stat Card */}
      {!comparisonActive && (
        <div className="p-3 bg-black/40 border border-white/10 rounded-lg flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider block">Estimated Search Area</span>
            <span className="text-lg font-black text-slate-100 font-mono">
              {singlePoint.areaKm2.toFixed(2)} km²
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-indigo-400 font-bold block">EXPONENTIAL GROWTH</span>
            <span className="text-xs text-slate-400 font-mono font-bold">
              {growthFactor}x vs T+5min
            </span>
          </div>
        </div>
      )}

      {/* Toggle Scenario Button */}
      <button
        onClick={() => setComparisonActive((prev) => !prev)}
        className={`w-full py-2.5 px-4 rounded-xl font-bold uppercase tracking-wider text-xs transition-all flex items-center justify-center gap-2 border shadow-lg ${
          comparisonActive
            ? "bg-slate-800 border-white/20 text-slate-200 hover:bg-slate-700"
            : "bg-gradient-to-r from-red-600 to-red-800 border-red-500/40 text-white shadow-[0_0_15px_rgba(239,68,68,0.4)] hover:scale-[1.01]"
        }`}
      >
        {comparisonActive ? "↩ Return to Single Timeline" : "⚡ Simulate Dispatch Delay"}
      </button>
    </div>
  );
}
