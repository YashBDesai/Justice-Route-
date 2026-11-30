"use client";

import { useState } from "react";
import Link from "next/link";

const SAMPLES = {
  vehicleTheft: `**LIVE DOCUMENT ANALYSIS: FIR AI_TEST_14_03_0511**

**District:** Mumbai Suburban  
**Police Station:** Borivali Police Station  
**Year:** 2026  

**FIR Number:** AI_TEST_14_03_0511  
**Date & Time of Registration:** 14 March 2026, 05:11 HRS  

---

### **Occurrence of Offence**

**Date From:** 14/03/2026  
**Date To:** 14/03/2026  

**Time From:** 20:00 HRS  
**Time To:** 21:30 HRS  

**Information Received Date:** 14/03/2026  
**Information Received Time:** 05:11 HRS  
**Type of Information:** Oral Information  

---

**Applicable Sections:**  
- IPC 378 / BNS 303 – Theft  
- IPC 379 / BNS 303(2) – Theft of Motor Vehicle  
- IPC 441 / BNS 329 – Criminal Trespass  

---

**Location of Incident:**  
Meghdoot, Kosamgo Nagar, Borivali West, Mumbai, Maharashtra – 400092  
(Beat No. 2, approximately 1.5 km from Borivali Police Station)

---

**Investigating Officer:**  
Inspector R. K. Patil (Badge No. MH-98765)  

---

**Complainant Details:**  
Name: Amit Sharma  
Father's Name: Rajesh Sharma  
Residential Address: Andheri West, Mumbai – 400053  

---

**Details of Stolen Property:**  
Vehicle: Silver Honda City  
Registration Number: MH-04-AB-1234  
Estimated Value: ₹8,50,000  

---

I, Amit Sharma, son of Rajesh Sharma, residing at Andheri West, Mumbai – 400053, hereby state that on 14 March 2026, at approximately 8:00 PM, I parked my silver Honda City bearing registration number MH-04-AB-1234 near Meghdoot, Kosamgo Nagar, Borivali West, Mumbai – 400092.

After parking the vehicle at the above-mentioned location, I left the area for my personal work. At approximately 9:30 PM, when I returned to the place where I had parked my vehicle, I found that my Honda City was missing. I searched the immediate vicinity and checked nearby areas in an attempt to locate the vehicle, but I could not find it.

The vehicle was parked at the aforementioned location for approximately one hour and thirty minutes. When I returned, the vehicle was no longer present at the parking location. I did not notice any signs of forced entry or damage at the location where the vehicle was parked. I have not authorized any person to take, move, or use my vehicle during my absence.

The missing vehicle is a silver Honda City, bearing registration number MH-04-AB-1234, with an approximate estimated value of ₹8,50,000 (Rupees Eight Lakh Fifty Thousand only). The vehicle is my property, and its disappearance has caused me considerable concern and financial loss.

I suspect that an unknown person or persons may have unlawfully taken my vehicle from the above-mentioned location without my consent. However, I am unable to identify the person responsible or provide further details regarding the manner in which the vehicle was taken at this time.

I therefore request the police authorities to register my complaint, conduct a thorough investigation into the theft of my vehicle, examine CCTV footage available from the nearby premises and surrounding roads for the relevant time period, verify any relevant information or witnesses, and take necessary steps to trace and recover my stolen vehicle. I further request that appropriate legal action be taken against the person or persons found responsible in accordance with applicable law.

I am willing to cooperate with the investigating authorities and provide any additional documents, vehicle ownership records, photographs, keys, or information required during the course of the investigation.

The above statement is given by me voluntarily and is true and correct to the best of my knowledge and belief.

Complainant: Amit Sharma
Date: 14 March 2026
Place: Boriori Police Station, Mumbai
Signature: ____________________

**Audit Trail:**  
Recorded on 14 March 2026 at 05:12:42 HRS`,

};

export default function FIRForm({ onAnalysisComplete, setLoading: externalSetLoading, loading: externalLoading }) {
  const [firText, setFirText] = useState(SAMPLES.vehicleTheft);
  const [internalLoading, setInternalLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [error, setError] = useState(null);

  const isLoading = externalLoading !== undefined ? externalLoading : internalLoading;
  const updateLoading = (val) => {
    if (externalSetLoading) externalSetLoading(val);
    setInternalLoading(val);
  };

  const handleAnalyze = async (e) => {
    if (e) e.preventDefault();
    if (!firText.trim()) return;

    setError(null);
    updateLoading(true);

    try {
      const response = await fetch("/api/analyze-fir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: firText }),
      });

      const data = await response.json();
      if (response.ok) {
        setAnalysisResult(data);
        if (typeof onAnalysisComplete === "function") {
          onAnalysisComplete(data);
        }
        // Save current case in sessionStorage so the Dashboard can pick it up
        if (typeof window !== "undefined") {
          sessionStorage.setItem("justice_route_active_case", JSON.stringify(data));
          sessionStorage.setItem("justice_route_active_fir_text", firText);
        }
      } else {
        setError(data.error || "Failed to analyze FIR text.");
      }
    } catch (err) {
      console.error("Analysis failed:", err);
      setError("Network or server connection failed. Please retry.");
    } finally {
      updateLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="glass p-8 border-l-4 border-l-indigo-500 bg-white/[0.01]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] text-indigo-400 font-mono uppercase tracking-widest mb-1 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Intelligence Document Ingestion Engine
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">
              Case Source <span className="gradient-text">Intelligence</span>
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-2xl">
              Upload, inspect, or paste verbatim First Information Reports (FIR). Extract verified incident entities,
              jurisdiction nodes, digital CCTV loops, and strategic investigation directives.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/"
              className="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/30 text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-lg transition-all flex items-center gap-2"
            >
              <span>← Strategic Dashboard</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Input Form */}
      <form onSubmit={handleAnalyze} className="glass p-6 space-y-6">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-slate-300 uppercase tracking-widest flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            Source Document Contents / Verbatim FIR Record
          </label>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500 font-mono">Load Sample:</span>
            <button
              type="button"
              onClick={() => {
                setFirText(SAMPLES.vehicleTheft);
                setAnalysisResult(null);
                setError(null);
              }}
              className="text-[11px] font-bold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 px-2.5 py-1 rounded transition-all"
            >
              🚗 Vehicle Theft (Borivali)
            </button>
            <button
              type="button"
              onClick={() => {
                setFirText(SAMPLES.shareFraud);
                setAnalysisResult(null);
                setError(null);
              }}
              className="text-[11px] font-bold text-fuchsia-400 hover:text-fuchsia-300 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 border border-fuchsia-500/30 px-2.5 py-1 rounded transition-all"
            >
              📈 Share Fraud (Kandivali)
            </button>
          </div>
        </div>

        <div className="relative">
          <textarea
            className="w-full h-80 bg-black/60 border border-white/10 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-indigo-500 font-mono text-xs sm:text-sm leading-relaxed transition-all resize-y custom-scrollbar"
            placeholder="Paste verbatim FIR text or investigation notes here..."
            value={firText}
            onChange={(e) => setFirText(e.target.value)}
          />
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3 text-red-300 text-sm">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between pt-2">
          <button
            type="submit"
            disabled={isLoading || !firText.trim()}
            className="w-full sm:w-auto min-w-[220px] bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3.5 px-8 rounded-xl transition-all shadow-[0_10px_30px_rgba(99,102,241,0.3)] hover:shadow-[0_15px_40px_rgba(99,102,241,0.5)] flex items-center justify-center gap-2 text-xs uppercase tracking-widest"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Processing Intelligence...</span>
              </>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                <span>Extract Case Intelligence</span>
              </>
            )}
          </button>

          <span className="text-[11px] text-slate-500 font-mono">
            Analyzes: Geocoding • CCTV Retention Loops • BNS/IPC Penal Frame • Escape Corridors
          </span>
        </div>
      </form>


      {/* Extracted Intelligence Results Section */}
      {analysisResult && (
        <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              Verified Case Intelligence Dossier
            </h2>
            <Link
              href="/"
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl transition-all shadow-[0_4px_20px_rgba(16,185,129,0.3)] flex items-center gap-2"
            >
              <span>Deploy on Strategic Map & Dashboard →</span>
            </Link>
          </div>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="glass p-4 border-l-4 border-l-indigo-500 bg-white/[0.01]">
              <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest block">FIR Number</span>
              <p className="text-base font-bold text-white mt-1">{analysisResult.investigation_details?.fir_no || "Registered"}</p>
              <span className="text-[11px] text-indigo-400 font-mono">{analysisResult.incident_information?.police_station}</span>
            </div>

            <div className="glass p-4 border-l-4 border-l-emerald-500 bg-white/[0.01]">
              <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest block">Crime Scene Location</span>
              <p className="text-sm font-semibold text-slate-200 mt-1 truncate" title={analysisResult.incident_information?.address}>
                {analysisResult.incident_information?.address}
              </p>
              <span className="text-[11px] text-emerald-400 font-mono">
                {analysisResult.incident_information?.latitude}, {analysisResult.incident_information?.longitude}
              </span>
            </div>

            <div className="glass p-4 border-l-4 border-l-fuchsia-500 bg-white/[0.01]">
              <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest block">Surveillance Radar</span>
              <p className="text-base font-bold text-white mt-1">
                {(analysisResult.nearby_cctv_sources || []).length} Mapped Nodes
              </p>
              <span className="text-[11px] text-fuchsia-400 font-mono">Loop Expiry Monitored</span>
            </div>

            <div className="glass p-4 border-l-4 border-l-amber-500 bg-white/[0.01]">
              <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest block">Intelligence Engine</span>
              <p className="text-xs font-bold text-amber-300 mt-1">
                {analysisResult.analysis_engine || "Forensic AI Active"}
              </p>
              <span className="text-[10px] text-slate-400 font-mono">Zero False Hallucination</span>
            </div>
          </div>

          {/* Sequential Investigation Roadmap Preview */}
          <div className="glass p-6 border-indigo-500/20">
            <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span>📋</span> Case-Grounded Investigation Roadmap ({analysisResult.structured_roadmap?.length || analysisResult.investigation_roadmap?.length || 0} Steps)
            </h3>
            <div className="space-y-4">
              {(analysisResult.structured_roadmap || []).map((step, idx) => (
                <div key={idx} className="bg-white/[0.02] border border-white/5 rounded-xl p-4 space-y-2 hover:border-indigo-500/30 transition-all">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-md bg-indigo-600/30 text-indigo-300 font-bold text-xs flex items-center justify-center border border-indigo-500/40">
                        {idx + 1}
                      </span>
                      <h4 className="text-sm font-bold text-white">{step.action}</h4>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${step.priority === "Critical"
                          ? "bg-red-500/20 text-red-300 border-red-500/30"
                          : "bg-indigo-500/20 text-indigo-300 border-indigo-500/30"
                        }`}
                    >
                      {step.priority || "High"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed pl-9">
                    <span className="text-slate-500 font-semibold">Why this matters:</span> {step.why}
                  </p>
                  {step.outcome && (
                    <p className="text-xs text-emerald-300/80 leading-relaxed pl-9">
                      <span className="text-slate-500 font-semibold">Expected outcome:</span> {step.outcome}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
