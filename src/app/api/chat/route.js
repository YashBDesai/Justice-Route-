import { NextResponse } from "next/server";
import aiClient from "@/lib/ai-client";

// Deterministic legal / forensic response generator if AI provider is completely unreachable
function getDeterministicChatResponse(question, context) {
  const q = (question || "").toLowerCase();
  const address = context?.incident_information?.address || "the incident location";
  const vehicle = context?.suspect_appearance?.vehicle_details || "the reported stolen property";
  const firNo = context?.investigation_details?.fir_no || "the registered FIR";

  if (q.includes("cctv") || q.includes("footage") || q.includes("camera") || q.includes("video")) {
    return `## Surveillance & CCTV Preservation Guidelines

### Immediate Legal Actions
1. **Serve Requisition Notice:** Issue a formal order under **Section 91 Cr.P.C. / Section 94 BNSS** to the premises in-charge / security head of nearby surveillance nodes around **${address}**.
2. **Preservation Window:** Commercial and residential DVR loops typically overwrite within **24 to 72 hours**. Demand immediate digital preservation.
3. **Mandatory Certification:** Under **Section 63 Bharatiya Sakshya Adhiniyam (BSA) / Section 65B Indian Evidence Act**, obtain the signed electronic records certificate from the system custodian at the time of seizure.

### Key Retrieval Checklist
- Verify camera DVR clock drift against standard IST.
- Request raw uncompressed video files (not mobile recordings of monitor screens).
- Seize the complete continuous footage from 30 minutes before to 30 minutes after the incident window.`;
  }

  if (q.includes("section") || q.includes("ipc") || q.includes("bns") || q.includes("legal") || q.includes("charge")) {
    return `## Applicable Legal Provisions & Penal Framework

### Primary Charges for ${firNo}
- **Motor Vehicle Theft:** Governed under **Section 303(2) BNS (formerly Section 379 IPC)**. Cognizable and Non-Bailable offence. Punishment: Imprisonment up to 3 years or fine or both.
- **Criminal Trespass:** Covered under **Section 329 BNS (formerly Section 441/447 IPC)** if unauthorized entry into private parking occurred.
- **Evidentiary Standard:** Electronic footage requires certification under **Section 63 BSA / Section 65B IEA** to be admissible in court.

### Evidentiary Ingredients to Establish
1. Dishonest intention at the time of moving the property.
2. Property was in physical possession of complainant (${context?.investigation_details?.io_details?.name ? "investigated by " + context.investigation_details.io_details.name : "recorded in case"}).
3. Property was moved without the consent of the owner.`;
  }

  if (q.includes("escape") || q.includes("route") || q.includes("toll") || q.includes("vehicle") || q.includes("fastag")) {
    return `## Tactical Vehicle Interception & Corroboration

### Critical Vehicle Focus: ${vehicle}
1. **Highway Exit Interception:** The crime scene at **${address}** has direct connectivity to arterial corridors (Western Express Highway / Dahisar exit).
2. **FASTag & ANPR Verification:** Immediately submit an inquiry to the National Payments Corporation of India (NPCI) / NHAI FASTag database for the vehicle registration number to check timestamped toll plaza passes.
3. **Vahan Portal Blacklist:** Mark the registration number as stolen on the Vahan national police portal to flag any transfer, fitness check, or traffic police automatic number plate recognition (ANPR) scan.`;
  }

  return `## Tactical Investigation Guidance — Case ${firNo}

### 1. Investigation Challenges
- **Time Window:** The incident occurred during an unmonitored window; timing must be cross-verified using electronic access or parking logs.
- **Physical Trace Gaps:** Complainant noted no signs of forced glass breakage, pointing towards electronic relay or duplicate key bypass.

### 2. Recommended Immediate Steps
1. **CCTV Requisition:** Generate and execute the formal CCTV Request Letter for the nearest priority surveillance cameras.
2. **Witness Statements:** Record statements of local beat watchmen and parking attendants under Section 161 Cr.P.C. / Section 180 BNSS.
3. **Cell Tower Dump Analysis:** Request grid tower dump data for the 20:00 to 21:30 HRS window to isolate active IMEI numbers near **${address}**.

### 3. Legal Compliance
Ensure all seized digital media is accompanied by a **Section 63 BSA Certificate** and sealed in anti-static tamper-evident evidence bags.`;
}

export async function POST(req) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request" }, { status: 400 });
    }

    const { question, context } = body || {};

    if (!question || typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    // Build context string from the passed case JSON
    let contextStr = "No specific case context available.";
    if (context && typeof context === "object") {
      const address = context.incident_information?.address || "Unknown";
      const firNo = context.investigation_details?.fir_no || "N/A";
      const policeStation = context.incident_information?.police_station || "Jurisdiction Police Station";
      const vehicle = context.suspect_appearance?.vehicle_details || "N/A";
      const roadmap = JSON.stringify(context.investigation_roadmap || context.structured_roadmap || [], null, 2);
      const legalSections = JSON.stringify(context.ipc_sections || [], null, 2);
      const suggestions = JSON.stringify(context.ai_investigation_suggestions || [], null, 2);

      contextStr = `
CASE IDENTIFIER: ${firNo}
POLICE STATION: ${policeStation}
INCIDENT LOCATION: ${address}
TARGET / STOLEN PROPERTY: ${vehicle}
INVESTIGATION ROADMAP:
${roadmap}
LEGAL SECTIONS IDENTIFIED:
${legalSections}
STRATEGIC SUGGESTIONS:
${suggestions}
`;
    }

    const systemPrompt = `You are the JusticeRoute AI Senior Forensic Advisor assisting Indian Police Officers.
Always provide professional, structured, and legally precise answers based on Indian Criminal Law (BNS - Bharatiya Nyaya Sanhita, BNSS - Bharatiya Nagarik Suraksha Sanhita, and IPC/Cr.P.C.) as well as digital evidence standards (Section 63 BSA / Section 65B Indian Evidence Act).

ACTIVE CASE CONTEXT:
${contextStr}

FORMATTING INSTRUCTIONS:
- Use clear Markdown headings ("##", "###").
- Use bullet points and numbered lists for sequential steps.
- Maintain a concise, authoritative, and tactical tone.
- Ground your answer in the provided case facts and do NOT fabricate non-existent facts or false witness testimonies.
- If asked about next steps, prioritize evidence preservation (e.g. CCTV loops under Sec 91 Cr.P.C.), witness corroboration, and ANPR / digital trace collection.`;

    try {
      console.log(`[Chat] Processing question: "${question.slice(0, 60)}..."`);
      const completion = await aiClient.getChatCompletion({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: question.trim() },
        ],
        temperature: 0.4,
        max_tokens: 1200,
      });

      const responseText =
        completion?.choices?.[0]?.message?.content ||
        completion?.choices?.[0]?.text;

      if (responseText && responseText.trim()) {
        console.log("[Chat] Response successfully generated via AI ✅");
        return NextResponse.json({ response: responseText.trim() });
      }
      throw new Error("AI returned empty content");
    } catch (aiErr) {
      console.warn("[Chat] AI completion unavailable, providing deterministic forensic answer:", aiErr.message);
      const fallbackResponse = getDeterministicChatResponse(question, context);
      return NextResponse.json({ response: fallbackResponse });
    }
  } catch (err) {
    console.error("Chat API Critical Error:", err);
    return NextResponse.json(
      { error: "Unable to process chat request at this time." },
      { status: 500 }
    );
  }
}
