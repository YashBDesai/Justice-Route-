# 🚓 JusticeRoute — Tactical Crime Intelligence Hub

> **AI-Powered Tactical Investigation Assistant for Law Enforcement Officers**

## 📌 Overview

In law enforcement, the first hours after a crime — the **Golden Hour** — determine whether
a case gets solved or goes cold. During this window, two clocks run at once: the suspect
gets farther away, and nearby CCTV evidence edges closer to being overwritten and lost.

**JusticeRoute** turns a raw First Information Report (FIR) into an actionable investigation
plan in minutes. It automatically classifies applicable legal sections (IPC/BNS), geocodes
the crime scene, discovers nearby CCTV nodes and police units, and generates court-compliant
Section 91 CrPC / Section 94 BNSS evidence requisition letters — all from one dashboard.

Two features push it further: a **live evidence-decay countdown** that tracks exactly how
long until nearby CCTV footage is overwritten, and a **Golden Hour response simulation** that
visualizes how a suspect's possible search radius expands with dispatch delay. Together, they
shift the tool from "here's the crime data" to "here's what to do next, and how fast."

## 🎯 Core Capabilities

- **AI-Powered FIR Parsing** — Extracts legal sections, offence classification, and case
  metadata using a resilient multi-tier Groq LLM pipeline.
- **Geo-Surveillance Discovery** — Live Overpass queries surface nearby CCTV-capable nodes
  and rank them by Haversine distance from the crime scene.
- **⏳ Evidence Decay Countdown** — Each camera gets a modeled DVR retention window; a live
  🟢/🟠/🔴 badge shows time left before footage is overwritten, and auto-prioritizes the most
  urgent cameras in the requisition letter generator.
- **🕐 Golden Hour Response Simulation** — Compares immediate vs. delayed dispatch by
  visualizing how the suspect's possible search radius grows over time.
- **Spatial Crime Hotspot Heatmap** — PostgreSQL density querying renders crime concentration
  across a jurisdiction.
- **1-Click Legal Document Generation** — Puppeteer-rendered CCTV requisition letters,
  auto-filled with case and camera-urgency details.
- **Forensic AI Chatbot** — Case-aware assistant for investigation roadmaps and legal
  breakdowns of applicable sections.
- **High-Resiliency Architecture** — Multi-key rotation, model fallback, and an offline
  emergency parser keep the system usable even during outages.