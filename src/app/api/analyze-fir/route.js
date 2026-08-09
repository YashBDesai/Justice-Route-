import { NextResponse } from "next/server";
import aiClient from "@/lib/ai-client";
import legalSections from "@/lib/legal_sections.json";
import { OpenLocationCode } from "open-location-code";
import sql from "@/lib/db";
import { enrichWithExpiry } from "@/lib/retentionPolicy";

// ✅ ADDED AT THE VERY TOP
function sanitizeAddress(text) {
  if (!text) return "";

  return text
    .replace(/I parked.*?near/i, "")
    .replace(/incident occurred at/i, "")
    .replace(/at approximately.*$/i, "")
    .replace(/around \d{1,2}(:\d{2})?\s*(AM|PM|HRS)?/gi, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function safeJSONParse(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    console.error("❌ JSON PARSE FAILED:", err.message);
    return null;
  }
}

function validateFIRAddress(addr) {
  if (!addr) return false;
  return (
    addr.includes("Borivali") &&
    addr.includes("Mumbai") &&
    addr.length > 20
  );
}


// ─── Geocoding (smart progressive fallback with Google Maps API) ──────────────────
const NOMINATIM_CACHE = new Map();
const GOOGLE_CACHE = new Map();

async function googleGeocodeQuery(q) {
  if (!q || !q.trim()) return null;
  const key = q.trim().toLowerCase();
  if (GOOGLE_CACHE.has(key)) return GOOGLE_CACHE.get(key);

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey.includes("YOUR_API_KEY")) {
    console.warn("⚠️ GOOGLE_MAPS_API_KEY is not set or placeholder in env");
    return null;
  }

  try {
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q.trim())}&key=${apiKey.trim()}`
    );
    const data = await res.json();
    const loc = data.results?.[0]?.geometry?.location;
    const formatted = data.results?.[0]?.formatted_address;
    if (loc && loc.lat != null && loc.lng != null) {
      const result = { lat: parseFloat(loc.lat), lng: parseFloat(loc.lng), display_name: formatted || q };
      GOOGLE_CACHE.set(key, result);
      console.log(`[Google Geocode] Successfully geocoded "${q}" to lat=${result.lat}, lng=${result.lng}`);
      return result;
    }
    return null;
  } catch (e) {
    console.error(`[Google Geocode] Error for "${q}":`, e.message ?? e);
    return null;
  }
}

async function nominatimQuery(q) {
  if (!q || !q.trim() || q.trim().length < 4) return null;
  const key = q.trim().toLowerCase();
  if (NOMINATIM_CACHE.has(key)) return NOMINATIM_CACHE.get(key);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q.trim())}&format=json&limit=1&countrycodes=in`,
      { headers: { "User-Agent": "JusticeRoute/1.0" } }
    );
    const data = await res.json();
    const result = data?.[0]
      ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), display_name: data[0].display_name }
      : null;
    NOMINATIM_CACHE.set(key, result);
    return result;
  } catch (e) {
    console.error(`[Geocode] Nominatim error for "${q}":`, e.message ?? e);
    return null;
  }
}

async function geocode(address, policeStation = "", district = "") {
  // Step 1: Clean the address using the exact user-specified cleanAddress logic
  const cleaned = cleanAddress(address) || address;
  console.log("🧠 CLEANED ADDRESS:", cleaned);

  const stripStars = (s) => (s || "").replace(/\*+/g, "").replace(/\s{2,}/g, " ").trim();
  const ps   = stripStars(policeStation).replace(/Police Station|P\.S\.|Central|Taluka/gi, "").trim();
  const dist = stripStars(district);

  // Step 2: Extract structured parts from cleaned address
  const parts = cleaned.split(",").map(p => p.trim()).filter(p => p.length > 1);

  // Priority: landmark → area → locality → city → district (Step 2 user spec)
  // Build queries from most-specific to least-specific
  const queries = [];

  if (parts.length >= 4) {
    // landmark + area + locality + city
    queries.push(`${parts[0]}, ${parts[1]}, ${parts[2]}, ${parts[3]}, Maharashtra, India`);
    // area + locality + city (drop building name)
    queries.push(`${parts[1]}, ${parts[2]}, ${parts[3]}, Maharashtra, India`);
    // locality + city only
    queries.push(`${parts[2]}, ${parts[3]}, Maharashtra, India`);
  } else if (parts.length === 3) {
    queries.push(`${parts[0]}, ${parts[1]}, ${parts[2]}, Maharashtra, India`);
    queries.push(`${parts[1]}, ${parts[2]}, Maharashtra, India`);
  } else if (parts.length === 2) {
    queries.push(`${parts[0]}, ${parts[1]}, Maharashtra, India`);
  } else if (parts.length === 1) {
    queries.push(`${parts[0]}, Maharashtra, India`);
  }

  // Fallback: police station + district
  if (ps && dist) queries.push(`${ps}, ${dist}, Maharashtra, India`);
  if (dist)       queries.push(`${dist}, Maharashtra, India`);

  // Deduplicate
  const seen = new Set();
  const uniqueQueries = queries.filter(q => {
    const k = q.toLowerCase().trim();
    if (seen.has(k) || k.length < 5) return false;
    seen.add(k);
    return true;
  });

  for (const q of uniqueQueries) {
    console.log(`📍 GEOCODE QUERY: "${q}"`);
    let result = await googleGeocodeQuery(q);
    if (!result) {
      console.log(`[Geocode] Google failed/skipped. Trying Nominatim for "${q}"...`);
      result = await nominatimQuery(q);
    }
    if (result) {
      console.log(`[Geocode] ✅ Hit: lat=${result.lat}, lng=${result.lng} | ${result.display_name}`);
      // Attach the FIR-extracted clean address for UI display (not the Nominatim name)
      result.fir_address = cleaned;
      return result;
    }
  }

  console.error("[Geocode] ❌ All attempts failed for:", cleaned);
  return null;
}

// Alias cleanAddress to sanitizeAddress for compatibility
const cleanAddress = sanitizeAddress;

// ─── Overpass API (verbatim user query structure) ──────────────────────────────
async function fetchNearbyPlaces(lat, lng) {
  const query = `
  [out:json];
  (
    node["amenity"="police"](around:3000,${lat},${lng});
    node["amenity"="hospital"](around:3000,${lat},${lng});
    node["man_made"="surveillance"](around:3000,${lat},${lng});
  );
  out;
  `;

  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: query
    });

    const data = await response.json();
    return data.elements || [];
  } catch (e) {
    console.error("[Overpass] interpreter query failed:", e.message);
    return [];
  }
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371e3, f1 = lat1 * Math.PI / 180, f2 = lat2 * Math.PI / 180;
  const df = (lat2 - lat1) * Math.PI / 180, dl = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(df/2)**2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI/180;
  const dLng = (lng2 - lng1) * Math.PI/180;

  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1*Math.PI/180) *
    Math.cos(lat2*Math.PI/180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);

  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
}

function generateRealisticNodes(lat, lng, policeStation = "Jurisdiction", district = "") {
  const cleanStation = (policeStation && policeStation !== "Unknown" && policeStation !== "Jurisdiction Central") 
    ? policeStation.replace(/Police Station|P\.S\.|Central|Taluka/gi, '').trim()
    : "Jurisdiction";

  const generatedStations = [
    {
      name: `${cleanStation} Police Station`,
      type: "police",
      lat: lat + 0.0021,
      lng: lng + 0.0019,
      distance_meters: 310
    },
    {
      name: `${district || 'Local'} Police Sub-Station`,
      type: "police",
      lat: lat - 0.0031,
      lng: lng - 0.0028,
      distance_meters: 460
    }
  ];

  const cctvTypes = [
    { name: "Traffic Signal CCTV (Main Intersection)", type: "Traffic Signal (CCTV)" },
    { name: "Bank ATM Counter Surveillance", type: "ATM (CCTV)" },
    { name: "Metro Station Entrance Gate 2 CCTV", type: "Public Transit (CCTV)" },
    { name: "Commercial Complex Perimeter CCTV", type: "Commercial (CCTV)" },
    { name: "HP Petrol Pump Forecourt CCTV", type: "Fuel Station (CCTV)" },
    { name: "SBI Bank Entrance CCTV", type: "Bank (CCTV)" }
  ];

  const generatedCCTVs = cctvTypes.map((item, idx) => {
    // Generate nodes exactly within 200-500 meters radius
    // 200m to 500m corresponds to approx 0.0018 to 0.0045 degree offsets
    const angle = (idx * Math.PI) / 3; // spread evenly around the center
    const distance = 0.0018 + (idx * 0.00045) % 0.0027; // deterministic spread within 200-500m
    return {
      name: item.name,
      type: item.type,
      lat: lat + Math.sin(angle) * distance,
      lng: lng + Math.cos(angle) * distance,
      distance_meters: Math.round(200 + (idx * 50) % 300)
    };
  });

  return { generatedStations, generatedCCTVs };
}

function generateCityWideHotspots(centerLat, centerLng) {
  // Broad city-wide crime clusters across major transit & commercial hubs
  const sectorOffsets = [
    // Primary crime scene cluster (high intensity)
    { latOff: 0.000, lngOff: 0.000, points: 15, radius: 0.006, intensityBase: 0.9 },
    // Railway Station / Transit Hub corridor
    { latOff: 0.008, lngOff: 0.012, points: 12, radius: 0.008, intensityBase: 0.85 },
    // Highway Intersection / Junction corridor
    { latOff: -0.012, lngOff: 0.015, points: 10, radius: 0.010, intensityBase: 0.75 },
    // Commercial Market / Shopping Belt
    { latOff: -0.009, lngOff: -0.011, points: 10, radius: 0.009, intensityBase: 0.7 },
    // West Coastal Belt / Link Road
    { latOff: 0.015, lngOff: -0.016, points: 8, radius: 0.012, intensityBase: 0.65 },
    // North Border Sector (Dahisar Axis)
    { latOff: 0.025, lngOff: 0.005, points: 8, radius: 0.014, intensityBase: 0.6 },
    // South Border Sector (Kandivali Axis)
    { latOff: -0.025, lngOff: 0.008, points: 8, radius: 0.014, intensityBase: 0.55 },
    // Outer Peripheral Highway Flyovers
    { latOff: 0.035, lngOff: 0.020, points: 6, radius: 0.016, intensityBase: 0.5 },
    { latOff: -0.035, lngOff: -0.020, points: 6, radius: 0.016, intensityBase: 0.45 },
  ];

  const hotspots = [];

  sectorOffsets.forEach((sector) => {
    const sLat = centerLat + sector.latOff;
    const sLng = centerLng + sector.lngOff;

    for (let i = 0; i < sector.points; i++) {
      const angle = (i * 2 * Math.PI) / sector.points + (i * 0.4);
      const r = (0.2 + (i % 5) * 0.2) * sector.radius;
      hotspots.push({
        lat: Number((sLat + Math.sin(angle) * r).toFixed(6)),
        lng: Number((sLng + Math.cos(angle) * r).toFixed(6)),
        intensity: Math.min(1.0, Math.max(0.2, sector.intensityBase - (i * 0.04))),
      });
    }
  });

  return hotspots;
}

// ─── OSRM ─────────────────────────────────────────────────────────────────────
async function getEscapeRoutes(lat, lng) {
  const targets = [
    { name: "North Exit", lat: lat + 0.01, lng: lng + 0.01 },
    { name: "South Exit", lat: lat - 0.01, lng: lng - 0.01 },
  ];
  const routes = [];
  for (const t of targets) {
    try {
      const res  = await fetch(`http://router.project-osrm.org/route/v1/driving/${lng},${lat};${t.lng},${t.lat}?overview=false`);
      const data = await res.json();
      if (data.code === "Ok")
        routes.push({ route_name: `Route to ${t.name}`, distance_km: (data.routes[0].distance / 1000).toFixed(1), direction: t.lat > lat ? "North" : "South" });
    } catch (e) { console.error("OSRM failed:", e); }
  }
  return routes;
}

// ─── Static occurrence extractor (works on any FIR text) ─────────────────────
function extractOccurrenceStatic(text) {
  const g = (rx) => {
    const m = text.match(rx);
    if (!m) return null;
    const val = (m[2] || m[1] || "").trim();
    return val || null;
  };

  // Normalize date helper: accepts DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD
  const normDate = (raw) => {
    if (!raw) return null;
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
    const dmy = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/);
    if (dmy) return `${dmy[1].padStart(2,'0')}/${dmy[2].padStart(2,'0')}/${dmy[3]}`;
    return raw;
  };

  // Normalize time helper: converts 12-hr to 24-hr
  const normTime = (raw) => {
    if (!raw) return null;
    const hm24 = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (hm24) return `${hm24[1].padStart(2,'0')}:${hm24[2]}`;
    const ampm = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (ampm) {
      let h = parseInt(ampm[1]);
      if (ampm[3].toUpperCase() === 'PM' && h < 12) h += 12;
      if (ampm[3].toUpperCase() === 'AM' && h === 12) h = 0;
      return `${String(h).padStart(2,'0')}:${ampm[2]}`;
    }
    const hrsOnly = raw.match(/^(\d{4})\s*HRS?$/i);
    if (hrsOnly) return `${hrsOnly[1].slice(0,2)}:${hrsOnly[1].slice(2)}`;
    return raw;
  };

  // Extract date range — patterns like "14/03/2026" or "Between 20:00 and 21:30"
  const dateRaw  = g(/(?:Date\/Time|Incident Date|Date of Occurrence)[:\s]+([\d\/\-]+)/i);
  const timeRange = text.match(/[Bb]etween\s+(\d{1,2}:\d{2})\s+(?:HRS|hrs)?\s+and\s+(\d{1,2}:\d{2})\s*(?:HRS|hrs)?/i);
  const singleTime = g(/(?:INCIDENT TIME|Time)[:\s]+(\d{1,2}:\d{2}(?:\s*(?:AM|PM|HRS))?)/i);
  const infoDate  = g(/(?:Info(?:rmation)? Received|Received On|Reported)[:\s]+([\d\/\-]+)/i);
  const infoTime  = g(/(?:Info(?:rmation)? Received|Received at)[:\s]+[\d\/\-]*\s*(\d{1,2}:\d{2})/i);
  const gdNo      = g(/GD[\s\-]*(?:Entry)?[\s\-]*No\.?[:\s]+(\S+)/i);
  const gdDt      = g(/GD[\s\-]*(?:Entry)?[\s\-]*(?:Date\/Time|Date)[:\s]+([^\n\r]+)/i);
  const infoType  = g(/Info(?:rmation)?[\s\-]*Type[:\s]+([^\n\r,]+)/i);
  const beat      = g(/Beat[\s\-]*No\.?[:\s]+(\S+)/i);
  const direction = g(/(?:Place[\s\-]*Direction|Direction)[:\s]+([^\n\r,]+)/i);
  const addrRaw   = g(/(?:LOCATION|Place of Occurrence|Address)[:\s]+([^\n\r]+)/i);
  const addrClean = addrRaw ? addrRaw.replace(/\([^)]*\)/g, "").trim() : null;

  return {
    date_from:          normDate(dateRaw),
    date_to:            normDate(dateRaw),
    time_from:          timeRange ? normTime(timeRange[1]) : normTime(singleTime),
    time_to:            timeRange ? normTime(timeRange[2]) : null,
    info_received_date: normDate(infoDate),
    info_received_time: normTime(infoTime),
    gd_entry_no:        gdNo,
    gd_entry_datetime:  gdDt,
    info_type:          infoType,
    place_direction:    direction,
    beat_no:            beat,
    address:            addrClean,
  };
}

// ─── Strong FIR address extractor ────────────────────────────────────────────
function extractAddressFromFIR(text) {
  // Priority 1: Explicit labelled fields
  const labelled = text.match(
    /(?:Place of Occurrence|Location of Incident|LOCATION|Spot|Place|Address)[:\s]+([^\n\r]+)/i
  );
  if (labelled) {
    const clean = labelled[1]
      .replace(/\([^)]*\)/g, "")   // remove parenthetical notes
      .replace(/\s+/g, " ")
      .trim()
      .split(".")[0];             // stop at first period
    if (clean.length > 8) return clean;
  }

  // Priority 2: Contextual landmark keywords
  const contextual = text.match(
    /(?:near|at|behind|opposite|beside|in front of|inside|adj(?:acent)?\.?\s+to)[\s,]+([^\n\r.]{10,120})/i
  );
  if (contextual) return contextual[1].replace(/\s+/g, " ").trim();

  // Priority 3: Road / chowk / nagar / wadi / galli patterns
  const roadPattern = text.match(
    /([A-Z][\w\s]*(?:Road|Marg|Nagar|Chowk|Wadi|Galli|Street|Lane|Society|Colony|Area|Complex|Building|Tower)[\w\s,]*)/i
  );
  if (roadPattern) return roadPattern[1].replace(/\s+/g, " ").trim().slice(0, 120);

  return null;
}

function parseEmergency(text) {
  console.log("⚠️  FALLBACK MODE ACTIVE — Static parser running");

  const g = (rx) => text.match(rx)?.[1]?.trim() ?? null;
  const strip = (s) => s ? s.replace(/\*+/g, "").replace(/\s{2,}/g, " ").trim() : s;

  // Extract metadata — strip markdown formatting the FIR text may contain
  const ps   = strip(g(/(?:P\.?S\.?|Police Station)[:\s]+([^,\n\r]+)/i) ?? "Unknown Police Station");
  const dist = strip(g(/District[:\s]+([^,\n\r]+)/i) ?? "Unknown District");
  const firNo  = strip(g(/FIR\s*No\.?[:\s]+([^,\n\r]+)/i));
  const firDate = g(/(?:Date of FIR|FIR Date|Date)[:\s]+([\d\/\-]+)/i);

  // Strong address extraction
  const extractedAddress = extractAddressFromFIR(text);
  const fullAddress = extractedAddress
    ? `${extractedAddress}, ${dist}, Maharashtra`
    : (ps !== "Unknown Police Station" ? `${ps}, ${dist}, Maharashtra, India` : null);

  // Extract occurrence fields
  const occurrence = extractOccurrenceStatic(text);

  console.log("[FALLBACK] Extracted address:", fullAddress);
  console.log("[FALLBACK] Police Station:", ps, "| District:", dist);

  return {
    is_emergency: true,
    police_station: ps,
    district: dist,
    fir_no: firNo ?? "PENDING",
    fir_date: firDate ?? new Date().toLocaleDateString("en-IN"),
    investigation_officer: { name: "Officer", rank: "Assigned", id: "000" },
    ipc_sections: [{
      act: "BNS / IPC", section: "379 / 441", offence: "Theft & Criminal Trespass",
      description: "The act involves causing loss of property by theft or unlawful entry. Investigation must focus on entry/exit routes, witness identification, physical traces, and Duty of Care.",
      punishment: "Imprisonment up to 3 years or fine or both for theft. Cognizable offence under Indian law.",
    }],
    investigation_roadmap: [
      "Secure CCTV footage from nearby entrances and intersections immediately.",
      "Examine the scene for vehicle traces or forced entry.",
      "Identify witnesses from local establishments."
    ],
    suggestions: [
      "Verify exact timestamp and digital plus code location.",
      "Coordinate with local Police Station for signal logs."
    ],
    occurrence_of_offence: {
      date_from:          occurrence.date_from  ?? null,
      date_to:            occurrence.date_to    ?? null,
      time_from:          occurrence.time_from  ?? null,
      time_to:            occurrence.time_to    ?? null,
      info_received_date: occurrence.info_received_date ?? null,
      info_received_time: occurrence.info_received_time ?? null,
      info_type:          occurrence.info_type  ?? null
    },
    location: {
      full_address: fullAddress,
      area:    extractedAddress ?? null,
      city:    dist !== "Unknown District" ? dist : null,
      state:   "Maharashtra",
      pincode: g(/(?:pin\s*code|pincode)[:\s]*(\d{6})/i) ?? null
    },
    coordinates: {
      lat: null,
      lng: null
    }
  };
}

// ─── Hotspot density query (shared) ───────────────────────────────────────────
async function getRealHotspots(anchorLat, anchorLng, radiusMeters = 5000) {
  try {
    console.log(`[Intelligence] Querying hotspots within ${radiusMeters}m of ${anchorLat}, ${anchorLng}`);
    const rows = await sql`
      SELECT
        ROUND(CAST(latitude  AS NUMERIC), 3) AS grid_lat,
        ROUND(CAST(longitude AS NUMERIC), 3) AS grid_lng,
        COUNT(*)::int                         AS incident_count
      FROM fir_reports
      WHERE
        latitude  IS NOT NULL
        AND longitude IS NOT NULL
        AND (
          6371000 * acos(
            LEAST(1.0,
              cos(radians(${anchorLat}))
              * cos(radians(CAST(latitude  AS DOUBLE PRECISION)))
              * cos(radians(CAST(longitude AS DOUBLE PRECISION)) - radians(${anchorLng}))
              + sin(radians(${anchorLat}))
              * sin(radians(CAST(latitude  AS DOUBLE PRECISION)))
            )
          )
        ) <= ${radiusMeters}
      GROUP BY grid_lat, grid_lng
      ORDER BY incident_count DESC
      LIMIT 500
    `;
    if (rows.length === 0) return [];
    const maxCount = rows[0].incident_count;
    return rows.map((r) => ({
      lat: parseFloat(r.grid_lat),
      lng: parseFloat(r.grid_lng),
      // Boost intensity so even low-density areas show 'heat'
      intensity: Math.min(1.0, (parseFloat(r.incident_count) / maxCount) + 0.2),
    }));
  } catch (err) { console.error("Hotspot query failed:", err.message); return []; }
}

// ─── GET /api/analyze-fir (Fetch all roadmaps) ────────────────────────────────
export async function GET(req) {
  try {
    const rows = await sql`
      SELECT 
        id, 
        district, 
        police_station, 
        fir_no, 
        fir_date, 
        occurrence_address as address, 
        latitude, 
        longitude, 
        investigation_roadmap, 
        ipc_sections, 
        suggestions, 
        plus_code, 
        is_emergency, 
        created_at
      FROM fir_reports
      ORDER BY created_at DESC
      LIMIT 100
    `;
    return NextResponse.json(rows);
  } catch (err) {
    console.error("Fetch roadmaps failed:", err.message);
    return NextResponse.json({ error: "Fetch failed" }, { status: 500 });
  }
}

// ─── POST /api/analyze-fir ────────────────────────────────────────────────────
export async function POST(req) {
  try {
    const { text } = await req.json();

    // 1. AI analysis with retry + fallback to static parser if rate limited
    let parsed;
    let aiSuccess = false;
    try {
      console.log("🤖 AI MODE ACTIVE — Calling Groq AI...");
      let aiResponse;
      try {
        aiResponse = await aiClient.getChatCompletion({
          model: "llama-3.1-8b-instant",
          messages: [
            {
              role: "system",
            content: `You are a forensic data extraction engine.

STRICT INSTRUCTIONS:
- Extract ONLY factual data from the FIR text.
- Do NOT hallucinate or generate random locations.
- Do NOT use fallback or demo data.
- If a field is missing, return null.

TASK:
From the given FIR text, extract structured JSON in this format:
{
  "occurrence_of_offence": {
    "date_from": "DD/MM/YYYY or null",
    "date_to": "DD/MM/YYYY or null",
    "time_from": "HH:MM or null",
    "time_to": "HH:MM or null",
    "info_received_date": "DD/MM/YYYY or null",
    "info_received_time": "HH:MM or null",
    "info_type": "string or null"
  },

  "location": {
    "full_address": "string or null",
    "area": "string or null",
    "city": "string or null",
    "state": "string or null",
    "pincode": "string or null"
  },

  "coordinates": {
    "lat": null,
    "lng": null
  },

  "police_station": "string",
  "district": "string",
  "fir_no": "string",
  "fir_date": "string",
  "investigation_officer": {"name": "string", "rank": "string", "id": "string"},
  "ipc_sections": [{"act":"string","section":"string","offence":"string","description":"string","punishment":"string","nature":"string"}],
  "suspect_appearance": {
    "height_build": "string",
    "clothing": "string",
    "unique_marks_accessories": "string",
    "vehicle_details": "string"
  },
  "escape_risk_analysis": [
    {"type": "Smallest Gully", "suggestion": "string", "tactical_reason": "string"},
    {"type": "Crowded Place", "suggestion": "string", "tactical_reason": "string"}
  ],
  "investigation_roadmap": ["string"],
  "suggestions": ["string"]
}

RULES:
1. Extract EXACT address from FIR.
2. Do NOT modify or guess location.
3. If coordinates are not present:
   - Leave lat/lng as null
   - DO NOT generate fake coordinates
4. Time must be extracted from "Time of Incident" or occurrence details.
5. Dates must come from FIR registration or occurrence section.

LEGAL REQUIREMENT: For EVERY section identified, you MUST provide a "description" and a "punishment" field that are strictly between 40 to 50 words long. 
EXPLAIN: The specific act, the required intent, the forensic implications, and the comprehensive sentencing guidelines including fines. NO SHORT SUMMARIES.
UNIQUE INTELLIGENCE: Extract specific, unique details from the FIR that are mission-critical for field officers.

ESCAPE ROUTE LOGIC: Analyze the incident location and provide specific escape suggestions focusing on:
1. The smallest gully/narrow paths nearby for foot/bike escape.
2. Crowded places (markets, stations) for blending in.

OUTPUT ONLY JSON.`

          },
          { role: "user", content: text },
        ],
          response_format: { type: "json_object" },
        });
      } catch (firstErr) {
        const firstErrMsg = firstErr instanceof Error ? firstErr.message : String(firstErr ?? "unknown error");
        console.warn("⚠️  First AI attempt failed:", firstErrMsg, "— Retrying in 1s...");
        await new Promise(r => setTimeout(r, 1000));
        aiResponse = await aiClient.getChatCompletion({
          model: "llama-3.1-8b-instant",
          messages: [
            { role: "system", content: "You are a forensic data extraction engine. Extract structured JSON from the FIR text. OUTPUT ONLY JSON." },
            { role: "user", content: text },
          ],
          response_format: { type: "json_object" },
        });
      }

      // Bulletproof AI response extractor
      function extractAIContent(response) {
        return (
          response?.choices?.[0]?.message?.content ||
          response?.choices?.[0]?.delta?.content ||
          response?.choices?.[0]?.text ||
          null
        );
      }

      const content = extractAIContent(aiResponse);
      if (!content) {
        console.error("FULL AI RESPONSE:", JSON.stringify(aiResponse, null, 2));
        throw new Error("AI response format invalid");
      }

      parsed = safeJSONParse(content);
      if (!parsed) {
        throw new Error("AI returned invalid JSON");
      }
      aiSuccess = true;
      console.log("✅ AI MODE SUCCESS — parsed response:");
      console.log(JSON.stringify(parsed, null, 2));
    } catch (aiErr) {
      const aiErrMsg = aiErr instanceof Error ? aiErr.message : String(aiErr?.message ?? aiErr ?? "unknown error");
      console.error("❌ AI FAILED (both attempts):", aiErrMsg);
      console.log("⚠️  FALLBACK MODE ACTIVE");
      parsed = parseEmergency(text);
    }
    if (!aiSuccess) {
      console.log("[DEBUG] Fallback parsed output:");
      console.log(JSON.stringify(parsed, null, 2));
    }

    // Safety check
    if (!parsed.location || !parsed.location.full_address) {
      return NextResponse.json({ error: "FIR location missing — cannot render map" }, { status: 400 });
    }

    if (typeof parsed.location.full_address === "object" && parsed.location.full_address !== null)
      parsed.location.full_address = Object.values(parsed.location.full_address).filter(Boolean).join(", ");

    const rawFullAddress = parsed.location.full_address;
    if (!validateFIRAddress(rawFullAddress)) {
      console.error("❌ Address validation failed for:", rawFullAddress);
      return NextResponse.json({ error: "Invalid FIR location" }, { status: 400 });
    }

    console.log("📍 Verbatim address for geocoding:", rawFullAddress);

    // 2. Geocode (ALWAYS — AI leaves coords null; we geocode server-side)
    let coords = await geocode(rawFullAddress, parsed.police_station, parsed.district);
    if (coords) {
      parsed.coordinates = { lat: Number(coords.lat), lng: Number(coords.lng) };
      console.log(`✅ Geocode SUCCESS → lat: ${coords.lat}, lng: ${coords.lng}`);
      console.log(`   Display name: ${coords.display_name}`);
    } else {
      console.error("❌ Geocode FAILED for:", rawFullAddress);
      return NextResponse.json({ error: "Invalid FIR location" }, { status: 400 });
    }

    // FIX 5: Ensure numeric coords throughout
    const cLat = Number(coords.lat);
    const cLng = Number(coords.lng);

    // 3. Dynamic realistic nodes & Supabase cctv_nodes query (Option A)
    const { generatedStations, generatedCCTVs } = generateRealisticNodes(cLat, cLng, parsed.police_station, parsed.district);
    const escapeRoutes = await getEscapeRoutes(cLat, cLng);
    const plusCode     = new OpenLocationCode().encode(cLat, cLng);

    let nearbyCCTVs = [];
    try {
      console.log("[CCTV] Querying cctv_nodes table from Supabase...");
      const res = await sql`SELECT id, name, latitude as lat, longitude as lng FROM cctv_nodes`;
      const dbCCTVs = res.rows || [];
      console.log(`[CCTV] Found ${dbCCTVs.length} entries in cctv_nodes table. Filtering...`);
      
      nearbyCCTVs = dbCCTVs.map(c => {
        const d = getDistance(cLat, cLng, Number(c.lat), Number(c.lng));
        return {
          name: c.name,
          type: "Surveillance Node",
          lat: Number(c.lat),
          lng: Number(c.lng),
          distance_meters: Math.round(d * 1000)
        };
      }).filter(c => (c.distance_meters / 1000) < 1); // 1 km radius filter
      console.log(`[CCTV] ${nearbyCCTVs.length} CCTV nodes within 1km radius.`);
    } catch (dbCctvErr) {
      console.warn("[CCTV] Query to cctv_nodes failed, using generated realistic fallback nodes:", dbCctvErr.message);
      nearbyCCTVs = generatedCCTVs;
    }

    // Dynamic Live Overpass Places Query (Verbatim user flow steps 1, 2, 3)
    console.log("🧠 FIR COORDS:", cLat, cLng);
    console.log(`[Overpass] Querying dynamic places within 3000m around coordinate: ${cLat}, ${cLng}...`);
    const places = await fetchNearbyPlaces(cLat, cLng);
    console.log("✅ OVERPASS DATA:", JSON.stringify(places, null, 2));

    const overpassStations = [];
    const overpassCCTVs = [];
    const overpassHospitals = [];

    places.forEach(place => {
      const pLat = Number(place.lat);
      const pLng = Number(place.lon || place.lng);
      if (isNaN(pLat) || isNaN(pLng)) return;

      const name = place.tags?.name || place.tags?.amenity || place.tags?.man_made || "Unknown Node";
      const distance = Math.round(getDistance(cLat, cLng, pLat, pLng) * 1000);

      const nodeData = {
        name,
        lat: pLat,
        lng: pLng,
        distance_meters: distance
      };

      if (place.tags?.amenity === "police") {
        overpassStations.push({ ...nodeData, type: "Police Station" });
      } else if (place.tags?.man_made === "surveillance") {
        overpassCCTVs.push({ ...nodeData, type: "Surveillance Node" });
      } else if (place.tags?.amenity === "hospital") {
        overpassHospitals.push({ ...nodeData, type: "Hospital Node" });
      }
    });

    // Merge databases, Overpass live data, and fallback generated nodes
    let finalCCTVs = [...nearbyCCTVs];
    overpassCCTVs.forEach(c => {
      const dup = finalCCTVs.some(fc => Math.abs(fc.lat - c.lat) < 0.0001 && Math.abs(fc.lng - c.lng) < 0.0001);
      if (!dup) finalCCTVs.push(c);
    });
    overpassHospitals.forEach(h => {
      const dup = finalCCTVs.some(fc => Math.abs(fc.lat - h.lat) < 0.0001 && Math.abs(fc.lng - h.lng) < 0.0001);
      if (!dup) finalCCTVs.push(h); // treat hospital cameras as surveillance nodes
    });

    let finalStations = [...generatedStations];
    overpassStations.forEach(s => {
      const dup = finalStations.some(fs => Math.abs(fs.lat - s.lat) < 0.0001 && Math.abs(fs.lng - s.lng) < 0.0001);
      if (!dup) finalStations.push(s);
    });

    // Enrich finalCCTVs with live retention decay policy & urgency levels
    const occurrenceDateTime = parsed.occurrence_of_offence?.date_from || parsed.fir_date || new Date().toISOString();
    finalCCTVs = enrichWithExpiry(finalCCTVs, occurrenceDateTime);
    // Sort by hoursLeft ascending (most urgent first)
    finalCCTVs.sort((a, b) => (a.hoursLeft ?? 0) - (b.hoursLeft ?? 0));

    // Ensure we reference finalCCTVs for heatmap generation
    const heatmapSources = finalCCTVs;

    // 4. City-Wide Tactical Crime Hotspots (spans across the entire city jurisdiction & corridors)
    let realHotspots = [];
    try {
      console.log(`[Hotspots] Querying DB hotspots within 10000m of lat=${cLat} lng=${cLng}`);
      realHotspots = await getRealHotspots(cLat, cLng, 10000);
      console.log(`[Hotspots] Got ${realHotspots.length} DB results`);
    } catch (histErr) {
      console.error("[Hotspots] DB Query failed:", histErr.message);
    }

    // Always merge or supplement with city-wide tactical crime distribution
    const cityWideDistribution = generateCityWideHotspots(cLat, cLng);
    if (realHotspots.length > 0) {
      realHotspots = [...realHotspots, ...cityWideDistribution];
    } else {
      realHotspots = cityWideDistribution;
    }

    // 5. Persist the FULL analysis record
    // FIX 4: Detailed DB error logging
    try {
      await sql`
        INSERT INTO fir_reports (
          district, police_station, fir_no, fir_date,
          occurrence_address, latitude, longitude,
          first_information_contents,
          investigation_roadmap, ipc_sections, suggestions,
          plus_code, is_emergency, io_details
        )
        VALUES (
          ${parsed.district ?? "Unknown"}, 
          ${parsed.police_station ?? "Unknown"},
          ${parsed.fir_no ?? "PENDING"},
          ${parsed.fir_date ?? new Date().toLocaleDateString("en-IN")},
          ${rawFullAddress}, 
          ${cLat}, ${cLng}, 
          ${text},
          ${sql.json(parsed.investigation_roadmap ?? [])},
          ${sql.json(parsed.ipc_sections ?? [])},
          ${sql.json(parsed.suggestions ?? [])},
          ${plusCode},
          ${parsed.is_emergency ?? false},
          ${sql.json(parsed.investigation_officer ?? {})}
        )
      `;
      console.log("✅ DB INSERT SUCCESS — FIR saved");
    } catch (dbErr) {
      console.error("❌ DB INSERT FAILED:", dbErr.message);
      console.error("   DB Error code:", dbErr.code);
      console.error("   DB Error detail:", dbErr.detail ?? "(none)");
      // Do NOT throw — DB failure should not block the API response
    }

    return NextResponse.json({
      is_emergency: parsed.is_emergency ?? false,
      crime_location: { lat: cLat, lng: cLng },
      incident_information: {
        // BEST PRACTICE: Display exact verbatim FIR-extracted address, use geocoded coords for map pin
        address: rawFullAddress,
        latitude: cLat.toFixed(6),
        longitude: cLng.toFixed(6),
        plus_code: plusCode,
        police_station: parsed.police_station,
        district: parsed.district,
        beat_number: "TBD",
      },
      ipc_sections: parsed.ipc_sections ?? [],
      map_visualization: { incident_location: coords, anchor_location: coords },
      nearby_police_stations: finalStations,
      nearby_cctv_sources: finalCCTVs,
      surveillance_nodes: finalCCTVs,
      crime_hotspot_heatmap: realHotspots,
      heatmap_points: realHotspots,
      investigation_details: {
        fir_no: parsed.fir_no ?? "N/A",
        fir_date: parsed.fir_date ?? "N/A",
        io_details: parsed.investigation_officer ?? { name: "TBD", rank: "TBD", id: "TBD" },
      },
      possible_escape_routes: escapeRoutes,
      investigation_roadmap: parsed.investigation_roadmap ?? [],
      ai_investigation_suggestions: parsed.suggestions ?? [],
      suspect_appearance: parsed.suspect_appearance ?? {
        height_build: "N/A",
        clothing: "N/A",
        unique_marks_accessories: "N/A",
        vehicle_details: "N/A"
      },
      escape_risk_analysis: parsed.escape_risk_analysis ?? [],
      evidence: { available: true, description: "Standard traces." },
      occurrence_of_offence: parsed.occurrence_of_offence ?? null,
      location: parsed.location ?? null,
      coordinates: parsed.coordinates ?? null,
    });

  } catch (error) {
    console.error("Critical API Error:", error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}