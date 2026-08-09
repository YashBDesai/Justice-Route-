"use client";

import React from "react";

const FIELD_CONFIG = [
  { key: "date_from", label: "Date From", icon: "📅", span: 1 },
  { key: "date_to", label: "Date To", icon: "📅", span: 1 },
  { key: "time_from", label: "Time From", icon: "🕐", span: 1 },
  { key: "time_to", label: "Time To", icon: "🕐", span: 1 },
  { key: "info_received_date", label: "Info Received Date", icon: "📋", span: 1 },
  { key: "info_received_time", label: "Info Received Time", icon: "🕑", span: 1 },
  { key: "info_type", label: "Info Type", icon: "📡", span: 1 },
  { key: "address", label: "Occurrence Address", icon: "📍", span: 2 },
];

export default function OccurrenceInfo({ data }) {
  const occurrence = data?.occurrence_of_offence || {};
  const location = data?.location || {};

  const uiData = {
    date_from: occurrence.date_from || "Not recorded",
    date_to: occurrence.date_to || "Not recorded",
    time_from: occurrence.time_from || "Not recorded",
    time_to: occurrence.time_to || "Not recorded",
    info_received_date: occurrence.info_received_date || "Not recorded",
    info_received_time: occurrence.info_received_time || "Not recorded",
    info_type: occurrence.info_type || "Not recorded",
    address: location.full_address || "Not available"
  };

  const hasAnyData = data && (
    Object.values(occurrence).some(v => v !== null && v !== "Not recorded" && v !== "") ||
    Object.values(location).some(v => v !== null && v !== "Not available" && v !== "")
  );

  return (
    <div className="occurrence-stage relative glass border border-cyan-500/20 bg-cyan-500/[0.02] rounded-2xl p-6 overflow-hidden">
      {/* Top glow accent line */}
      <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-500/60 to-transparent" />

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-sm font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
          Occurrence of Offence
        </h3>
        <span className="text-[10px] font-mono bg-cyan-500/10 text-cyan-300 px-3 py-1 rounded-full border border-cyan-500/20 uppercase tracking-widest">
          Extracted Intelligence
        </span>
      </div>

      {/* Empty state */}
      {!hasAnyData ? (
        <div className="flex items-center gap-3 text-slate-500 text-xs italic py-4">
          <span className="w-5 h-5 rounded-full border border-slate-700 flex items-center justify-center text-slate-600 shrink-0">?</span>
          Occurrence details could not be extracted from this FIR. Fields like date, time, location, and info type will appear here once the FIR is processed.
        </div>
      ) : (
        /* Grid of fields */
        <div className="grid grid-cols-2 gap-3">
          {FIELD_CONFIG.map(({ key, label, icon, span }) => {
            const value = uiData[key];
            const isMissing = !value || ["null", "undefined", "not recorded", "not available"].includes(String(value).toLowerCase());
            return (
              <div
                key={key}
                className={`occurrence-metric ${span === 2 ? "col-span-2" : "col-span-1"} bg-black/30 rounded-xl border border-white/[0.06] p-3 flex flex-col gap-1 hover:border-cyan-500/30 transition-all`}
              >
                <span className="metric-label text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1">
                  <span>{icon}</span>
                  {label}
                </span>
                {!isMissing ? (
                  <span
                    className={`metric-value text-sm font-semibold leading-snug ${key === "address"
                        ? "text-slate-200"
                        : key.includes("date") || key.includes("time")
                          ? "text-cyan-300 font-mono"
                          : "text-slate-200"
                      }`}
                  >
                    {value}
                  </span>
                ) : (
                  <span className="metric-value text-sm text-slate-600 italic">Not recorded</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
