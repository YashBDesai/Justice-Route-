"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import ForensicChatbot from "@/components/ForensicChatbot";
import OccurrenceInfo from "@/components/OccurrenceInfo";
import GoldenHourControls from "@/components/GoldenHourControls";

// Dynamically import MapView to disable SSR
const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="h-64 bg-slate-800 animate-pulse rounded-xl flex items-center justify-center text-slate-500">
      Loading Tactical Map...
    </div>
  ),
});

const DEFAULT_SAMPLE_FIR = `**LIVE DOCUMENT ANALYSIS: FIR AI_TEST_14_03_0511**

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
- IPC 379 / BNS 303(2) – Theft of Vehicle  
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

**Time of Incident:**  
Between 20:00 HRS and 21:30 HRS on Tuesday  

---

**Statement of the Complainant:**  
I, Amit Sharma, state that I parked my silver Honda City near Meghdoot, Kosamgo Nagar, Borivali West, Mumbai at approximately 8:00 PM. Upon returning at around 9:30 PM, I discovered the vehicle missing. No signs of forced entry were observed.  

I request registration of FIR under IPC 379 / BNS 303(2) and necessary investigation.

---

**Audit Trail:**  
Recorded on 14 March 2026 at 05:12:42 HRS`;

export default function Home() {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showLegalDetails, setShowLegalDetails] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [firText, setFirText] = useState(DEFAULT_SAMPLE_FIR);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [selectedCCTVLocation, setSelectedCCTVLocation] = useState("");
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [pdfNotification, setPdfNotification] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState(null);

  // Golden Hour Simulation State
  const [escapeMode, setEscapeMode] = useState("vehicle");
  const [sliderMinutes, setSliderMinutes] = useState(10);
  const [comparisonActive, setComparisonActive] = useState(false);
  const [activeStory, setActiveStory] = useState(0);
  const storyStages = [
    "Case signal",
    "Search radius",
    "Scene address",
    "Evidence window",
    "CCTV action",
    "Source FIR",
    "Legal frame",
    "Roadmap",
    "Next move",
  ];

  // Clipboard copy helper
  const copyToClipboard = async (text, label) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopyFeedback(label);
      setTimeout(() => setCopyFeedback(null), 2500);
    } catch (err) {
      console.warn("Clipboard copy failed:", err);
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    const setPointer = (event) => {
      root.style.setProperty("--cursor-x", `${event.clientX}px`);
      root.style.setProperty("--cursor-y", `${event.clientY}px`);
    };
    const setProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      root.style.setProperty("--story-progress", `${max > 0 ? (window.scrollY / max) * 100 : 0}%`);
    };
    window.addEventListener("pointermove", setPointer, { passive: true });
    window.addEventListener("scroll", setProgress, { passive: true });
    setProgress();
    return () => {
      window.removeEventListener("pointermove", setPointer);
      window.removeEventListener("scroll", setProgress);
    };
  }, []);

  useEffect(() => {
    const nodes = document.querySelectorAll("[data-story]");
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          setActiveStory(Number(entry.target.dataset.storyIndex || 0));
        }),
      { threshold: 0.12 }
    );
    nodes.forEach((node, index) => {
      node.dataset.storyIndex = index;
      observer.observe(node);
    });
    return () => observer.disconnect();
  }, [analysis]);

  const CCTV_SOURCES = [
    "ATM Camera (High Angle)",
    "Traffic Signal Camera (RLVD/Speed)",
    "Mall Entrance/Exit Surveillance",
    "Petrol Pump Forecourt Camera",
    "Bank Security (Counter/Entrance)",
    "Commercial Complex Perimeter",
    "Residential Society Main Gate",
  ];

  const syncToFastAPI = async (currentAnalysis, text) => {
    if (!currentAnalysis || currentAnalysis.error) return;
    const payload = {
      case_id: currentAnalysis.incident_information?.plus_code || "case_001",
      fir_text: text,
      roadmap: (currentAnalysis.structured_roadmap || currentAnalysis.investigation_roadmap || []).map(
        (step, idx) => ({
          step_id: idx + 1,
          title: typeof step === "object" ? step.action : step.split(": ")[0] || "Investigation Step",
          description: typeof step === "object" ? `${step.action}: ${step.why}` : step,
          status: "pending",
          priority: typeof step === "object" ? step.priority?.toLowerCase() || "high" : "high",
        })
      ),
      generated_at: new Date().toISOString(),
      ipc_suggestions: currentAnalysis.ai_investigation_suggestions || [],
    };
    try {
      await fetch("/api/save-roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Non-blocking sync
    }
  };

  const analyzeFIRText = async (textToAnalyze) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze-fir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToAnalyze }),
      });
      const data = await response.json();
      if (response.ok) {
        setAnalysis(data);
        setError(null);
        syncToFastAPI(data, textToAnalyze);
      } else {
        setError(data.error || "Failed to analyze FIR location.");
      }
    } catch (err) {
      console.error("Initial load failed:", err);
      setError("Network error: Failed to connect to intelligence API.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Check if session storage has a case passed from /FIR
    if (typeof window !== "undefined") {
      try {
        const savedCase = sessionStorage.getItem("justice_route_active_case");
        const savedText = sessionStorage.getItem("justice_route_active_fir_text");
        if (savedCase) {
          const parsedCase = JSON.parse(savedCase);
          setAnalysis(parsedCase);
          if (savedText) setFirText(savedText);
          return;
        }
      } catch {}
    }

    analyzeFIRText(DEFAULT_SAMPLE_FIR);
  }, []);

  useEffect(() => {
    if (analysis?.nearby_cctv_sources?.length > 0) {
      const urgentNode = analysis.nearby_cctv_sources[0];
      if (urgentNode && urgentNode.name) {
        setSelectedCCTVLocation(urgentNode.name);
      }
    }
  }, [analysis]);

  const handleGeneratePDF = async (location) => {
    if (!location) return;
    setIsGeneratingPDF(true);
    setPdfNotification(null);

    try {
      const targetDate =
        analysis?.occurrence_of_offence?.date_from ||
        analysis?.investigation_details?.fir_date ||
        "14/03/2026";
      const targetTime = analysis?.occurrence_of_offence?.time_from
        ? `${analysis.occurrence_of_offence.time_from} to ${analysis.occurrence_of_offence.time_to || "22:00 HRS"}`
        : "18:00 to 22:00 HRS";

      const payload = {
        date: new Date().toLocaleDateString("en-IN"),
        receiver_name: "The Manager / Security In-Charge",
        organization: location.split("(")[0].trim(),
        address:
          typeof analysis?.incident_information?.address === "object"
            ? Object.values(analysis.incident_information.address).filter(Boolean).join(", ")
            : analysis?.incident_information?.address || "Borivali West, Mumbai",
        phone: "+91-22-289XXXXX",
        officer_name:
          analysis?.investigation_details?.io_details?.name || "Inspector R. K. Patil",
        officer_address: `${analysis?.incident_information?.police_station || "Borivali Police Station"}, ${analysis?.incident_information?.district || "Mumbai Suburban"}`,
        court_name: "Court of Metropolitan Magistrate",
        court_location: analysis?.incident_information?.district || "Mumbai",
        cctv_date: targetDate,
        cctv_time: targetTime,
        cctv_location: location,
        mobile: "+91-98200XXXXX",
        email: "borivali.ps@mahapolice.gov.in",
        fir_no: analysis?.investigation_details?.fir_no || "AI_TEST_14_03_0511",
      };

      const res = await fetch("/api/generate-cctv-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "PDF Generation Failed");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `CCTV_Request_${location.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setPdfNotification({ type: "success", text: `Official CCTV Requisition PDF downloaded for ${location}` });
      setTimeout(() => setPdfNotification(null), 4000);
    } catch (e) {
      console.error("PDF Generate Error:", e);
      setPdfNotification({ type: "error", text: e.message || "Failed to download CCTV Requisition PDF" });
      setTimeout(() => setPdfNotification(null), 5000);
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  return (
    <div className="story-shell space-y-12 animate-in fade-in duration-700">
      <div className="story-progress" aria-hidden="true" />

      {/* Floating Copy Feedback Toast */}
      {copyFeedback && (
        <div className="fixed top-20 right-6 z-[3000] bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-[0_10px_30px_rgba(16,185,129,0.4)] border border-emerald-400 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <span>✓</span>
          <span>{copyFeedback}</span>
        </div>
      )}

      {/* Story Navigator */}
      <aside className="story-navigator hidden xl:flex" aria-label="Investigation flow">
        <span className="story-kicker">Case flow</span>
        <strong>{storyStages[activeStory] || storyStages[0]}</strong>
        <div className="story-stages">
          {storyStages.map((stage, index) => (
            <i key={stage} className={index === activeStory ? "is-active" : ""} title={stage} />
          ))}
        </div>
      </aside>

      {/* Hero Command Banner */}
      <header className="command-hero story-reveal is-visible" data-story>
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-end xl:justify-between gap-8">
          <div className="max-w-3xl">
            <div className="hero-eyebrow flex items-center gap-3 text-emerald-300 mb-4">
              <i className="status-dot" />
              <span>Live Case Intelligence / {analysis?.incident_information?.district || "Mumbai Suburban"}</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-[-.045em] mb-4 text-white leading-[.98]">
              Tactical <span className="gradient-text">Crime Intelligence</span>
            </h1>
            <p className="text-slate-300/85 text-base md:text-lg max-w-2xl leading-relaxed">
              Jurisdiction:{" "}
              <span className="text-emerald-400 font-semibold underline decoration-emerald-500/30">
                {analysis?.incident_information?.police_station || "Borivali Police Station"}{" "}
                {analysis?.incident_information?.district ? `(${analysis.incident_information.district})` : ""}
              </span>
              . Real-world hotspot mapping, surveillance loop decay monitoring, and strategic response directive.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-5 text-right shrink-0">
            <div className="hero-stat">
              <p className="telemetry-label text-slate-500">Case state</p>
              <p className="text-sm font-bold text-emerald-300 mt-1">ANALYSED</p>
            </div>
            <div className="hero-stat">
              <p className="telemetry-label text-slate-500">Forensic Engine</p>
              <p className="text-sm font-bold text-white mt-1">
                {analysis?.ai_active ? "AI ACTIVE" : "DETERMINISTIC"}
              </p>
            </div>
            <div className="hero-stat">
              <p className="telemetry-label text-slate-500">Evidence Radar</p>
              <p className="text-sm font-bold text-fuchsia-300 mt-1">
                {(analysis?.nearby_cctv_sources || []).length} NODES
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Intelligence Grid */}
      <div className="grid grid-cols-1 gap-8">
        <section className="space-y-6">
          {loading ? (
            <div className="glass p-12 flex flex-col items-center justify-center text-center space-y-6 min-h-[500px]">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-indigo-500/20 rounded-full" />
                <div className="absolute inset-0 w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              </div>
              <div className="space-y-2">
                <p className="text-xl font-medium text-slate-200">Processing Tactical Intelligence</p>
                <p className="text-slate-500 max-w-xs mx-auto text-sm">
                  Geocoding incident location, monitoring CCTV loop decay, and synthesizing roadmap...
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="glass p-12 flex flex-col items-center justify-center text-center space-y-6 min-h-[400px] border-red-500/20 bg-red-500/[0.02]">
              <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-500 text-3xl animate-pulse">
                ⚠️
              </div>
              <div className="space-y-3">
                <p className="text-xl font-bold text-red-400">Location / Intelligence Notice</p>
                <p className="text-slate-400 max-w-md mx-auto text-sm leading-relaxed">{error}</p>
              </div>
              <div className="flex gap-4">
                <button
                  onClick={() => analyzeFIRText(DEFAULT_SAMPLE_FIR)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase px-6 py-2.5 rounded-lg transition-all"
                >
                  Reload Verified Sample Case
                </button>
                <Link
                  href="/FIR"
                  className="bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold uppercase px-6 py-2.5 rounded-lg border border-white/10 transition-all"
                >
                  ✎ Open Case Source Intelligence
                </Link>
              </div>
            </div>
          ) : analysis && !analysis.error ? (
            <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
              {/* TOP LEVEL COMMAND CENTER GRID */}
              <div
                className="map-chapter story-reveal grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch"
                data-story
              >
                {/* Left: dominant Map panel (lg:col-span-2) */}
                <div className="stage-map lg:col-span-2 glass border-indigo-500/20 p-1.5 flex flex-col justify-between overflow-hidden shadow-[0_0_30px_rgba(74,14,103,0.15)] rounded-2xl">
                  <div className="p-4 flex items-center justify-between border-b border-white/5 mb-1.5">
                    <h2 className="text-sm font-black text-slate-100 uppercase tracking-widest flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
                      Interactive Tactical Intelligence Map
                    </h2>
                    <span className="text-[10px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-mono px-2 py-0.5 rounded-md uppercase">
                      Live GPS Sync
                    </span>
                  </div>
                  <div className="flex-1 rounded-xl overflow-hidden h-full flex flex-col min-h-[480px]">
                    <MapView
                      center={[
                        parseFloat(analysis.incident_information?.latitude || 19.229813),
                        parseFloat(analysis.incident_information?.longitude || 72.847138),
                      ]}
                      markers={[
                        ...(analysis.nearby_police_stations || []).map((p) => ({ ...p, type: "Police Station" })),
                        ...(analysis.nearby_cctv_sources || []).map((p) => ({ ...p, type: "Surveillance Node" })),
                        ...(analysis.map_visualization?.anchor_location
                          ? [{ ...analysis.map_visualization.anchor_location, type: "Police Station" }]
                          : []),
                      ]}
                      hotspots={analysis.crime_hotspot_heatmap || []}
                      goldenHourProps={{
                        mode: escapeMode,
                        sliderMinutes,
                        comparisonActive,
                      }}
                      onCCTVSelect={(source) => setSelectedCCTVLocation(source)}
                      cctvSources={CCTV_SOURCES}
                      selectedSource={selectedCCTVLocation}
                      onGenerateLetter={handleGeneratePDF}
                    />
                  </div>
                </div>

                {/* Right: stacked stat cards & Golden Hour controls (lg:col-span-1) */}
                <div className="lg:col-span-1 flex flex-col gap-6 justify-between">
                  {/* Golden Hour Control Panel */}
                  <GoldenHourControls
                    mode={escapeMode}
                    setMode={setEscapeMode}
                    sliderMinutes={sliderMinutes}
                    setSliderMinutes={setSliderMinutes}
                    comparisonActive={comparisonActive}
                    setComparisonActive={setComparisonActive}
                    hasFIR={!!analysis}
                  />

                  {/* Card 1: Active Surveillance */}
                  <div className="telemetry-card flex-1 glass p-6 border-l-4 border-l-indigo-500 text-indigo-400 bg-white/[0.01] hover:bg-white/[0.02] transition-all flex flex-col justify-between group shadow-[0_4px_20px_rgba(74,14,103,0.05)]">
                    <div>
                      <div className="flex justify-between items-start mb-4">
                        <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Surveillance Feed</h3>
                        <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 px-2 py-0.5 rounded">
                          ACTIVE SCANNING
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2 mb-2">
                        <span className="text-6xl font-black text-slate-50 tracking-tighter group-hover:text-indigo-400 transition-colors">
                          {(analysis.nearby_cctv_sources || []).length}
                        </span>
                        <span className="text-sm font-bold text-slate-500 uppercase tracking-widest">Feeds Mapped</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Surveillance nodes, traffic signals, and visual collection inputs active within the 3km tactical radius.
                      </p>
                    </div>
                    <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] font-bold text-slate-500">
                      <span>RADAR STATUS</span>
                      <span className="text-emerald-400">100% OPERATIONAL</span>
                    </div>
                  </div>

                  {/* Card 2: Response Unit Hub */}
                  <div className="telemetry-card flex-1 glass p-6 border-l-4 border-l-fuchsia-500 text-fuchsia-400 bg-white/[0.01] hover:bg-white/[0.02] transition-all flex flex-col justify-between group shadow-[0_4px_20px_rgba(74,14,103,0.05)]">
                    <div>
                      <div className="flex justify-between items-start mb-4">
                        <h3 className="text-xs font-bold text-fuchsia-400 uppercase tracking-widest">Response Units</h3>
                        <span className="text-[10px] font-bold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/20 px-2 py-0.5 rounded">
                          DISPATCH READY
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2 mb-2">
                        <span className="text-5xl font-black text-slate-50 tracking-tighter group-hover:text-fuchsia-400 transition-colors">
                          {analysis.nearby_police_stations?.length
                            ? (
                                [...analysis.nearby_police_stations].sort(
                                  (a, b) => a.distance_meters - b.distance_meters
                                )[0].distance_meters / 1000
                              ).toFixed(2) + " km"
                            : "N/A"}
                        </span>
                        <span className="text-sm font-bold text-slate-500 uppercase tracking-widest">ETA 3 MIN</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Nearest emergency dispatch unit:{" "}
                        <span className="text-slate-200 font-bold">
                          {analysis.nearby_police_stations?.length
                            ? [...analysis.nearby_police_stations].sort(
                                (a, b) => a.distance_meters - b.distance_meters
                              )[0].name
                            : "Local Station"}
                        </span>
                        .
                      </p>
                    </div>
                    <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] font-bold text-slate-500">
                      <span>DISPATCH STATUS</span>
                      <span className="text-fuchsia-400">JURISDICTION STABILIZED</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* BLOCK 2 & 3: Target Address & Precise Location Intelligence with COPY BUTTONS */}
              <div className="story-ribbon story-reveal grid grid-cols-1 md:grid-cols-2 gap-6" data-story>
                {/* Target Address Card */}
                <div className="glass p-6 border-l-4 border-l-indigo-500 flex flex-col justify-between bg-white/[0.01]">
                  <div>
                    <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-3">Target Address</h3>
                    <p className="text-lg text-slate-100 font-medium leading-relaxed">
                      {typeof analysis.incident_information.address === "object" &&
                      analysis.incident_information.address !== null
                        ? Object.values(analysis.incident_information.address).filter(Boolean).join(", ")
                        : analysis.incident_information.address}
                    </p>
                  </div>
                  {analysis.incident_information.police_station && (
                    <div className="mt-4 pt-4 border-t border-white/5 flex flex-wrap gap-3">
                      {analysis.nearby_police_stations?.length > 0 && (
                        <div className="bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/20">
                          <span className="text-[10px] font-black text-emerald-400 uppercase tracking-tighter block">
                            Nearest Response Unit
                          </span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-sm font-bold text-slate-200">
                              {[...analysis.nearby_police_stations].sort((a, b) => a.distance_meters - b.distance_meters)[0].name}
                            </p>
                            <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/20">
                              {(
                                [...analysis.nearby_police_stations].sort(
                                  (a, b) => a.distance_meters - b.distance_meters
                                )[0].distance_meters / 1000
                              ).toFixed(2)}{" "}
                              km
                            </span>
                          </div>
                        </div>
                      )}
                      {analysis.incident_information.district && (
                        <div className="bg-slate-500/10 p-2.5 rounded-lg border border-white/5 flex flex-col justify-center">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter block">
                            District
                          </span>
                          <p className="text-sm font-bold text-slate-300">{analysis.incident_information.district}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Precise Location Intelligence Card with Latitude & Longitude Copy Buttons */}
                <div className="glass p-6 border-l-4 border-l-emerald-500 bg-white/[0.01] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest">
                        Precise Location Intelligence
                      </h3>
                      <button
                        onClick={() =>
                          copyToClipboard(
                            `${analysis.incident_information.latitude}, ${analysis.incident_information.longitude}`,
                            "Combined coordinates copied"
                          )
                        }
                        className="text-[10px] font-bold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5"
                        title="Copy both Latitude and Longitude"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                        <span>Copy Coordinates (Lat, Lng)</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-2.5 font-mono">
                      {/* Latitude Row */}
                      <div className="flex justify-between items-center text-sm bg-black/30 p-2 rounded-lg border border-white/5">
                        <span className="text-slate-400 font-bold text-xs uppercase">LATITUDE</span>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-200 font-bold">{analysis.incident_information.latitude}</span>
                          <button
                            onClick={() =>
                              copyToClipboard(analysis.incident_information.latitude, "Latitude copied")
                            }
                            className="text-slate-400 hover:text-emerald-300 p-1 hover:bg-white/5 rounded transition-colors"
                            title="Copy Latitude"
                            aria-label="Copy Latitude"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                          </button>
                        </div>
                      </div>

                      {/* Longitude Row */}
                      <div className="flex justify-between items-center text-sm bg-black/30 p-2 rounded-lg border border-white/5">
                        <span className="text-slate-400 font-bold text-xs uppercase">LONGITUDE</span>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-200 font-bold">{analysis.incident_information.longitude}</span>
                          <button
                            onClick={() =>
                              copyToClipboard(analysis.incident_information.longitude, "Longitude copied")
                            }
                            className="text-slate-400 hover:text-emerald-300 p-1 hover:bg-white/5 rounded transition-colors"
                            title="Copy Longitude"
                            aria-label="Copy Longitude"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Digital Address (Plus Code) */}
                  <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-tight">
                      Plus Code (Open Location):
                    </span>
                    <button
                      onClick={() =>
                        copyToClipboard(analysis.incident_information.plus_code, "Plus code copied")
                      }
                      className="text-xs text-emerald-300 font-mono font-bold hover:underline flex items-center gap-1.5"
                      title="Copy Plus Code"
                    >
                      <span>{analysis.incident_information.plus_code}</span>
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                    </button>
                  </div>
                </div>
              </div>

              {/* BLOCK 3: Occurrence Details */}
              <div className="story-reveal" data-story>
                <OccurrenceInfo data={analysis} />
              </div>

              {/* CCTV Request Generator Section */}
              <section
                className="evidence-act story-reveal glass p-6 border-fuchsia-500/20 bg-fuchsia-500/[0.02]"
                data-story
              >
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xs font-bold text-fuchsia-400 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-fuchsia-500 animate-pulse" />
                    Surveillance Requisition (CCTV Request Letter)
                  </h3>
                  <div className="text-[10px] text-slate-500 font-mono uppercase tracking-tighter">
                    Jurisdiction: {analysis.incident_information.police_station}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <p className="text-sm text-slate-400 leading-relaxed">
                      Generate an official legal requisition letter under{" "}
                      <span className="text-fuchsia-300 font-bold">Section 91 Cr.P.C. / Section 94 BNSS</span> to secure
                      and preserve surveillance footage before automatic DVR loop erasure.
                    </p>

                    <div className="bg-black/40 p-4 rounded-xl border border-white/5 space-y-3">
                      <div className="flex flex-col gap-2 bg-white/[0.03] p-3 rounded-lg">
                        <label className="text-[10px] text-slate-500 uppercase font-black tracking-widest">
                          Tactical Node Selection
                        </label>
                        <select
                          value={selectedCCTVLocation}
                          onChange={(e) => setSelectedCCTVLocation(e.target.value)}
                          className="w-full bg-black/40 border border-fuchsia-500/20 rounded-lg px-3 py-2 text-xs text-fuchsia-300 font-bold focus:outline-none focus:border-fuchsia-500/50 transition-all cursor-pointer"
                        >
                          <option value="" className="bg-slate-900 text-slate-400">
                            Select Target Camera Node...
                          </option>
                          {(analysis?.nearby_cctv_sources || []).map((node, idx) => {
                            const symbol =
                              node.urgency === "CRITICAL"
                                ? "🔴 CRITICAL"
                                : node.urgency === "WARNING"
                                ? "🟠 URGENT"
                                : "🟢 SAFE";
                            return (
                              <option key={idx} value={node.name} className="bg-slate-900 text-white">
                                {symbol} {node.name} (DVR: {node.retentionDays || 3}d loop)
                              </option>
                            );
                          })}
                          {(!analysis?.nearby_cctv_sources || analysis.nearby_cctv_sources.length === 0) &&
                            CCTV_SOURCES.map((s) => (
                              <option key={s} value={s} className="bg-slate-900 text-white">
                                {s}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="flex justify-between items-center bg-white/[0.03] p-2.5 rounded-lg text-xs">
                        <span className="text-[10px] text-slate-500 uppercase font-bold">Investigating Officer</span>
                        <span className="text-slate-300 font-medium">
                          {analysis?.investigation_details?.io_details?.name || "Inspector R. K. Patil"}
                        </span>
                      </div>
                    </div>

                    {pdfNotification && (
                      <div
                        className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                          pdfNotification.type === "success"
                            ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30"
                            : "bg-red-500/10 text-red-300 border border-red-500/30"
                        }`}
                      >
                        <span>{pdfNotification.type === "success" ? "✓" : "⚠️"}</span>
                        <span>{pdfNotification.text}</span>
                      </div>
                    )}

                    <button
                      disabled={!selectedCCTVLocation || isGeneratingPDF}
                      onClick={() => handleGeneratePDF(selectedCCTVLocation)}
                      className="stamp-button w-full py-4 rounded-xl font-bold uppercase tracking-widest text-[11px] transition-all duration-300 flex items-center justify-center gap-3 disabled:opacity-40 disabled:grayscale bg-fuchsia-600 text-white shadow-[0_10px_30px_rgba(192,38,211,0.3)] hover:shadow-[0_15px_40px_rgba(192,38,211,0.5)] active:scale-95 cursor-pointer"
                    >
                      {isGeneratingPDF ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Generating Official Requisition PDF...</span>
                        </>
                      ) : (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /></svg>
                          <span>Generate & Download CCTV Requisition Letter</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="hidden lg:block border-l border-white/5 pl-8">
                    <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">
                      Legal Compliance & Preservation Framework
                    </h4>
                    <div className="space-y-3">
                      <div className="p-3 bg-white/[0.01] rounded-lg border border-white/5">
                        <span className="text-[10px] text-fuchsia-400 font-bold block mb-1">
                          SECTION 91 Cr.P.C. / SECTION 94 BNSS NOTICE
                        </span>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          The document carries a formal summons order instructing the camera custodian to produce the
                          unedited footage covering the crime scene timeframe.
                        </p>
                      </div>
                      <div className="p-3 bg-white/[0.01] rounded-lg border border-white/5">
                        <span className="text-[10px] text-emerald-400 font-bold block mb-1">
                          SECTION 63 BSA / 65B EVIDENCE CERTIFICATE
                        </span>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          Requires execution of mandatory digital evidence certificates so the video remains admissible in
                          court.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Case Source FIR Section (Story stage: Source FIR) */}
              <section
                className="source-strip story-reveal glass p-6 border-indigo-500/20 bg-indigo-500/[0.02]"
                data-story
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div>
                    <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                      Case Source Intelligence (FIR Ingestion Record)
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Verbatim source document powering this case&apos;s geospatial hotspots and investigation directives.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {isEditing ? (
                      <button
                        onClick={async () => {
                          setIsEditing(false);
                          await analyzeFIRText(firText);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold uppercase px-4 py-2 rounded-lg transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                      >
                        ✓ Re-Analyze FIR & Sync
                      </button>
                    ) : (
                      <button
                        onClick={() => setIsEditing(true)}
                        className="bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-bold uppercase px-4 py-2 rounded-lg border border-white/10 transition-all flex items-center gap-1.5"
                      >
                        ✎ Edit / Custom FIR
                      </button>
                    )}
                    <Link
                      href="/FIR"
                      className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-[11px] font-bold uppercase px-4 py-2 rounded-lg border border-indigo-500/30 transition-all"
                    >
                      Open Full Dossier →
                    </Link>
                  </div>
                </div>

                {isEditing ? (
                  <textarea
                    value={firText}
                    onChange={(e) => setFirText(e.target.value)}
                    className="w-full h-48 bg-black/60 border border-indigo-500/40 rounded-xl p-4 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500 transition-all leading-relaxed custom-scrollbar"
                    placeholder="Enter verbatim FIR text..."
                  />
                ) : (
                  <div className="bg-black/30 rounded-xl p-4 border border-white/5 max-h-40 overflow-y-auto custom-scrollbar">
                    <pre className="text-xs text-slate-300 font-mono whitespace-pre-wrap leading-relaxed">
                      {firText}
                    </pre>
                  </div>
                )}
              </section>

              {/* Legal Provisions & Penal Clauses */}
              <div
                className="legal-field story-reveal glass p-8 border-t-4 border-t-fuchsia-600 bg-fuchsia-600/[0.02]"
                data-story
              >
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-2xl font-bold text-white flex items-center gap-3">
                    <span className="w-2 h-7 bg-fuchsia-600 rounded-full" />
                    Legal Provisions & Penal Clauses
                  </h3>
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => setShowLegalDetails(!showLegalDetails)}
                      className={`text-xs font-bold uppercase tracking-widest px-4 py-2 rounded-lg border transition-all duration-300 ${
                        showLegalDetails
                          ? "bg-fuchsia-600 border-fuchsia-500 text-white shadow-[0_0_15px_rgba(192,38,211,0.4)]"
                          : "bg-fuchsia-500/5 border-fuchsia-500/20 text-fuchsia-400 hover:bg-fuchsia-500/10"
                      }`}
                    >
                      {showLegalDetails ? "✕ Hide All Details" : "👁 Show All Details"}
                    </button>
                    <span className="hidden md:inline-block text-[12px] text-fuchsia-400 font-bold uppercase tracking-widest bg-fuchsia-500/5 px-4 py-1.5 rounded-full border border-fuchsia-500/10">
                      BNS / IPC References
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                  {(analysis.ipc_sections || []).map((s, i) => (
                    <div
                      key={i}
                      className={`legal-clause group relative glass p-6 rounded-xl border-white/5 transition-all duration-300 ${
                        showLegalDetails
                          ? "border-fuchsia-500/40 bg-fuchsia-500/[0.05]"
                          : "hover:border-fuchsia-500/40 hover:bg-fuchsia-500/[0.05]"
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className="bg-fuchsia-600 text-white text-xs font-black px-3 py-1.5 rounded shadow-[0_0_10px_rgba(192,38,211,0.3)]">
                          SECTION {s.section}
                        </div>
                        <span className="text-xs text-slate-400 font-bold uppercase tracking-tighter opacity-70">
                          {s.act}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-slate-100 group-hover:text-fuchsia-300 transition-colors mb-2">
                        {s.offence}
                      </h4>
                      <div
                        className={`overflow-hidden transition-all duration-500 ease-in-out ${
                          showLegalDetails
                            ? "max-h-[500px] opacity-100"
                            : "max-h-0 opacity-0 group-hover:max-h-[500px] group-hover:opacity-100"
                        }`}
                      >
                        <div className="pt-4 border-t border-fuchsia-500/20 space-y-3">
                          <p className="text-xs text-slate-300 leading-relaxed italic">&ldquo;{s.description}&rdquo;</p>
                          {s.punishment && (
                            <div className="bg-fuchsia-500/5 p-2.5 rounded-lg border border-fuchsia-500/10">
                              <span className="text-[10px] font-black text-fuchsia-400 uppercase tracking-tighter block mb-1">
                                Punishment
                              </span>
                              <p className="text-xs text-slate-200 font-medium">{s.punishment}</p>
                            </div>
                          )}
                          {s.nature && (
                            <div className="bg-emerald-500/5 p-2.5 rounded-lg border border-emerald-500/10">
                              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-tighter block mb-1">
                                Classification
                              </span>
                              <p className="text-xs text-slate-200 font-medium">{s.nature}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Contextual Sequential Investigation Roadmap */}
              <div className="roadmap-rail story-reveal glass p-6" data-story>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                      Sequential Investigation Roadmap
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Actionable, sequential steps prioritized by forensic urgency and evidentiary gaps.
                    </p>
                  </div>
                  <span className="text-[10px] bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono px-3 py-1 rounded-full uppercase">
                    Case-Grounded Plan
                  </span>
                </div>

                <div className="space-y-4">
                  {(analysis.structured_roadmap || []).length > 0 ? (
                    analysis.structured_roadmap.map((step, i) => (
                      <div
                        key={i}
                        className="roadmap-step bg-white/[0.015] border border-white/5 hover:border-indigo-500/30 rounded-xl p-5 transition-all space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
                          <div className="flex items-center gap-3">
                            <span className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-black text-xs flex items-center justify-center shrink-0">
                              {i + 1}
                            </span>
                            <h4 className="text-sm font-bold text-slate-100">{step.action}</h4>
                          </div>
                          <span
                            className={`self-start sm:self-auto text-[10px] font-bold px-2.5 py-0.5 rounded-md uppercase border ${
                              step.priority === "Critical"
                                ? "bg-red-500/20 text-red-300 border-red-500/30"
                                : step.priority === "High"
                                ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                : "bg-indigo-500/20 text-indigo-300 border-indigo-500/30"
                            }`}
                          >
                            {step.priority || "Standard"} Priority
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pl-0 sm:pl-10">
                          <div>
                            <span className="text-slate-500 font-semibold block mb-0.5">Why this matters:</span>
                            <p className="text-slate-300 leading-relaxed">{step.why}</p>
                          </div>
                          <div>
                            <span className="text-slate-500 font-semibold block mb-0.5">Supporting Case Data:</span>
                            <p className="text-slate-300 leading-relaxed italic">{step.evidence}</p>
                          </div>
                        </div>

                        {step.outcome && (
                          <div className="bg-black/30 rounded-lg p-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 pl-0 sm:pl-3 border border-white/5">
                            <div>
                              <span className="text-emerald-400 font-semibold">Expected Outcome: </span>
                              <span className="text-slate-300">{step.outcome}</span>
                            </div>
                            {step.next_action && (
                              <div className="text-[11px] text-indigo-300/90 shrink-0">
                                <span className="font-semibold text-indigo-400">Next: </span>
                                {step.next_action}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    analysis.investigation_roadmap.map((step, i) => (
                      <div key={i} className="roadmap-step flex gap-4 group p-3 bg-white/[0.01] rounded-lg">
                        <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-xs font-bold text-indigo-400 shrink-0">
                          {i + 1}
                        </div>
                        <p className="text-sm text-slate-300 pt-0.5 leading-relaxed">{step}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Strategic Suggestions & Tactical Intelligence Grid */}
              <div className="intel-constellation story-reveal grid grid-cols-1 lg:grid-cols-2 gap-6" data-story>
                {/* Strategic Suggestions */}
                <div className="suggestion-field glass p-6 border-indigo-500/10 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest">
                        Strategic Investigation Suggestions
                      </h3>
                      <span className="text-[10px] text-slate-500 font-mono">PRIORITIZED LEADS</span>
                    </div>
                    <ul className="space-y-3.5">
                      {(analysis.ai_investigation_suggestions || []).map((suggest, i) => (
                        <li key={i} className="flex items-start gap-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                          <span>{suggest}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/5 text-[11px] text-slate-500 font-mono">
                    Grounded in Section 91 Cr.P.C., electronic retention loops, and FASTag toll intelligence.
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* CARD 1: Suspect Appearance & Vehicle Intelligence */}
                  <div className="glass p-5 bg-white/[0.02] border-t-2 border-t-amber-500/50 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-xs font-bold text-amber-400 uppercase tracking-widest">
                          Suspect & Target Profile
                        </h3>
                        <span className="text-[9px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30 uppercase font-mono">
                          {analysis.suspect_appearance?.status || "Case Intel"}
                        </span>
                      </div>

                      <div className="space-y-3 text-xs">
                        {analysis.suspect_appearance?.accused_name && (
                          <div className="border-b border-white/5 pb-2">
                            <span className="text-[10px] text-slate-500 uppercase font-bold block mb-0.5">Accused / Suspect</span>
                            <span className="text-slate-100 font-semibold">{analysis.suspect_appearance.accused_name}</span>
                          </div>
                        )}
                        <div className="border-b border-white/5 pb-2">
                          <span className="text-[10px] text-slate-500 uppercase font-bold block mb-0.5">Vehicle Target</span>
                          <span className="text-amber-300 font-bold text-sm block">
                            {analysis.suspect_appearance?.vehicle_details || "No vehicle recorded"}
                          </span>
                        </div>
                        <div className="border-b border-white/5 pb-2">
                          <span className="text-[10px] text-slate-500 uppercase font-bold block mb-0.5">Physical Build</span>
                          <span className="text-slate-300 text-[11px] leading-tight block">
                            {analysis.suspect_appearance?.height_build || "Not recorded in initial FIR"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-bold block mb-0.5">Modus Operandi (MO)</span>
                          <span className="text-slate-300 text-[11px] leading-tight block">
                            {analysis.suspect_appearance?.modus_operandi || "Trace analysis in progress"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CARD 2: Tactical Escape Risk */}
                  <div className="glass p-5 bg-white/[0.02] border-t-2 border-t-red-500/50 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-xs font-bold text-red-400 uppercase tracking-widest">
                          Tactical Escape Risk
                        </h3>
                        <span className="text-[9px] bg-red-500/20 text-red-300 px-2 py-0.5 rounded border border-red-500/30 uppercase font-mono">
                          Assessed
                        </span>
                      </div>

                      <div className="space-y-3">
                        {(analysis.escape_risk_analysis || []).map((risk, i) => {
                          const isRisk = risk.status === "Risk Identified";
                          const isInsufficient = risk.status === "Insufficient Information to Assess";
                          return (
                            <div key={i} className="border-b border-white/5 pb-2.5 last:border-0 last:pb-0 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-300">{risk.type}</span>
                                <span
                                  className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                    isRisk
                                      ? "bg-red-500/20 text-red-300 border border-red-500/30"
                                      : isInsufficient
                                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                      : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                  }`}
                                >
                                  {risk.status || "Assessed"}
                                </span>
                              </div>
                              <p className="text-xs text-slate-100 font-medium leading-tight">{risk.suggestion}</p>
                              <p className="text-[10px] text-slate-400 italic leading-snug">{risk.tactical_reason}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* CARD 3: Emergency Response Hubs */}
                  <div className="glass p-4 bg-white/[0.02] border-t-2 border-t-emerald-500/50">
                    <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest mb-3">Emergency Hubs</h3>
                    <div className="space-y-2">
                      {(analysis.nearby_police_stations || []).slice(0, 3).map((station, i) => (
                        <div key={i} className="flex justify-between items-center text-xs border-b border-white/5 pb-1">
                          <span className="text-slate-300 truncate max-w-[130px]">{station.name}</span>
                          <span className="text-slate-400 font-mono text-[11px]">
                            {(station.distance_meters / 1000).toFixed(1)} km
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* CARD 4: Surveillance Nodes */}
                  <div className="glass p-4 bg-white/[0.02] border-t-2 border-t-indigo-500/50">
                    <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-3">Surveillance Cameras</h3>
                    <div className="space-y-2">
                      {(analysis.nearby_cctv_sources || []).slice(0, 3).map((cctv, i) => (
                        <div key={i} className="flex justify-between items-center text-xs border-b border-white/5 pb-1">
                          <span className="text-slate-300 truncate max-w-[130px]">{cctv.name}</span>
                          <span className="text-slate-400 font-mono text-[11px]">{cctv.distance_meters}m</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Floating Chatbot Toggle Button */}
      {!isChatOpen && (
        <div className="fixed bottom-4 right-4 z-[2100]">
          <button
            onClick={() => setIsChatOpen(true)}
            aria-label="Open AI Forensic Strategist"
            className="ai-orb group relative flex items-center gap-3 px-5 py-3.5 rounded-xl font-bold uppercase tracking-widest text-[11px] transition-all duration-300 bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_10px_30px_rgba(99,102,241,0.4)] hover:shadow-[0_15px_40px_rgba(99,102,241,0.6)] cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8V4H8" /><rect width="16" height="12" x="4" y="8" rx="2" /><path d="M2 14h2" /><path d="M20 14h2" /><path d="M15 13v2" /><path d="M9 13v2" /></svg>
            <span>Consult AI Strategist</span>
            <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full border border-slate-900 animate-pulse" />
          </button>
        </div>
      )}

      {/* Forensic Chatbot Modal */}
      <ForensicChatbot
        context={{ ...analysis, fir_text: firText }}
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
      />
    </div>
  );
}
