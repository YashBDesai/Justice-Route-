import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/**
 * Wraps text into lines that fit within maxWidth using a given font and size.
 */
function wrapText(text, maxWidth, font, fontSize) {
  const words = text.split(" ");
  const lines = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testWidth = font.widthOfTextAtSize(testLine, fontSize);
    if (testWidth <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

/**
 * Builds a compliant official police requisition letter using pdf-lib.
 * This runs natively in any Node.js, Vercel Serverless, or Edge environment without Chrome.
 */
async function generatePDFWithPdfLib(data) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 in points
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

  const margin = 50;
  const contentWidth = width - margin * 2;
  let y = height - 50;

  // Header
  const headerLine1 = "GOVERNMENT OF MAHARASHTRA - POLICE DEPARTMENT";
  const headerLine2 = "OFFICIAL REQUISITION FOR SURVEILLANCE / CCTV FOOTAGE";
  const headerLine3 = "(ISSUED UNDER SECTION 91 Cr.P.C. / SECTION 94 BHARATIYA NAGARIK SURAKSHA SANHITA)";

  const w1 = fontBold.widthOfTextAtSize(headerLine1, 12);
  page.drawText(headerLine1, { x: (width - w1) / 2, y, size: 12, font: fontBold, color: rgb(0.1, 0.1, 0.1) });
  y -= 16;

  const w2 = fontBold.widthOfTextAtSize(headerLine2, 11);
  page.drawText(headerLine2, { x: (width - w2) / 2, y, size: 11, font: fontBold, color: rgb(0.15, 0.15, 0.15) });
  y -= 14;

  const w3 = fontItalic.widthOfTextAtSize(headerLine3, 8.5);
  page.drawText(headerLine3, { x: (width - w3) / 2, y, size: 8.5, font: fontItalic, color: rgb(0.3, 0.3, 0.3) });
  y -= 12;

  // Decorative Rule
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 1.5,
    color: rgb(0.2, 0.2, 0.2),
  });
  y -= 3;
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 0.5,
    color: rgb(0.4, 0.4, 0.4),
  });
  y -= 18;

  // Metadata Row: Reference and Date
  const refText = `Ref: CCTV/REQ/${new Date().getFullYear()}/${data.fir_no || "CR-412"}`;
  const dateText = `Date: ${data.date || new Date().toLocaleDateString("en-IN")}`;
  page.drawText(refText, { x: margin, y, size: 9.5, font: fontBold, color: rgb(0.2, 0.2, 0.2) });
  const dateW = fontRegular.widthOfTextAtSize(dateText, 9.5);
  page.drawText(dateText, { x: width - margin - dateW, y, size: 9.5, font: fontRegular, color: rgb(0.2, 0.2, 0.2) });
  y -= 20;

  // Addressee
  page.drawText("To,", { x: margin, y, size: 10, font: fontBold });
  y -= 14;
  page.drawText(data.receiver_name || "The Manager / Security In-Charge", { x: margin, y, size: 10, font: fontRegular });
  y -= 13;
  page.drawText(data.organization || "Commercial Establishment / Surveillance Control", { x: margin, y, size: 10, font: fontBold });
  y -= 13;
  const addrLines = wrapText(data.address || "Crime Scene Jurisdiction", contentWidth * 0.65, fontRegular, 9.5);
  for (const al of addrLines) {
    page.drawText(al, { x: margin, y, size: 9.5, font: fontRegular });
    y -= 12;
  }
  if (data.phone && data.phone !== "undefined") {
    page.drawText(`Contact: ${data.phone}`, { x: margin, y, size: 9, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
    y -= 14;
  } else {
    y -= 4;
  }

  // Subject
  y -= 4;
  const subjectPrefix = "SUBJECT: ";
  const subjectBody = `Statutory Requisition for Urgent Production & Preservation of CCTV Footage in connection with Investigation of FIR No. ${data.fir_no || "Registered Offence"}.`;
  page.drawText(subjectPrefix, { x: margin, y, size: 10, font: fontBold, color: rgb(0.1, 0.1, 0.1) });
  const prefixW = fontBold.widthOfTextAtSize(subjectPrefix, 10);
  const subjLines = wrapText(subjectBody, contentWidth - prefixW, fontBold, 9.5);
  for (let i = 0; i < subjLines.length; i++) {
    const lx = i === 0 ? margin + prefixW : margin;
    page.drawText(subjLines[i], { x: lx, y, size: 9.5, font: fontBold, color: rgb(0.1, 0.1, 0.1) });
    y -= 13;
  }
  y -= 4;

  // Salutation & Opening
  page.drawText("Respected Sir / Madam,", { x: margin, y, size: 10, font: fontRegular });
  y -= 14;

  const introText =
    `This is to notify you that an active criminal investigation is underway regarding an incident within the jurisdiction of ${data.officer_address || "this Police Station"}, currently pending before the ${data.court_name || "Court of Metropolitan Magistrate"}, ${data.court_location || "Mumbai"}. I, ${data.officer_name || "Investigating Officer"}, am leading this inquiry.`;
  const introLines = wrapText(introText, contentWidth, fontRegular, 9.5);
  for (const line of introLines) {
    page.drawText(line, { x: margin, y, size: 9.5, font: fontRegular, color: rgb(0.15, 0.15, 0.15) });
    y -= 13;
  }
  y -= 4;

  const demandText =
    "For establishing the timeline, identifying suspects, and corroborating vehicle movements, high-definition electronic footage from your surveillance installation is urgently required for the following specified window:";
  const demandLines = wrapText(demandText, contentWidth, fontRegular, 9.5);
  for (const line of demandLines) {
    page.drawText(line, { x: margin, y, size: 9.5, font: fontRegular, color: rgb(0.15, 0.15, 0.15) });
    y -= 13;
  }
  y -= 8;

  // Table of Target Details
  const tableTop = y;
  const rowHeight = 20;
  const tableRows = [
    { label: "Target Camera Location:", value: data.cctv_location || "Perimeter Surveillance Node" },
    { label: "Incident / Target Date:", value: data.cctv_date || "Date of Occurrence" },
    { label: "Critical Footage Window:", value: data.cctv_time || "18:00 to 22:00 HRS" },
    { label: "Station Jurisdiction:", value: data.officer_address || "Borivali Police Station" },
  ];
  const tableHeight = tableRows.length * rowHeight;

  // Background box for table
  page.drawRectangle({
    x: margin,
    y: tableTop - tableHeight,
    width: contentWidth,
    height: tableHeight,
    color: rgb(0.97, 0.98, 0.99),
    borderColor: rgb(0.75, 0.8, 0.85),
    borderWidth: 1,
  });

  tableRows.forEach((row, i) => {
    const rowY = tableTop - (i + 1) * rowHeight + 5;
    page.drawText(row.label, {
      x: margin + 12,
      y: rowY,
      size: 9.5,
      font: fontBold,
      color: rgb(0.2, 0.2, 0.3),
    });
    page.drawText(row.value, {
      x: margin + 180,
      y: rowY,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.1, 0.1, 0.1),
    });
    if (i < tableRows.length - 1) {
      page.drawLine({
        start: { x: margin, y: tableTop - (i + 1) * rowHeight },
        end: { x: margin + contentWidth, y: tableTop - (i + 1) * rowHeight },
        thickness: 0.5,
        color: rgb(0.85, 0.88, 0.9),
      });
    }
  });

  y = tableTop - tableHeight - 16;

  // Statutory Warning Notice Box
  const noticeBoxPadding = 10;
  const noticeHeader = "[MANDATORY STATUTORY NOTICE: Section 91 Cr.P.C. / Section 94 BNSS]";
  const noticeBody =
    `The digital DVR/NVR retention loop cycle for target node (${data.cctv_location || "Surveillance Node"}) is subject to imminent automatic overwriting. Immediate electronic preservation is legally mandatory. Non-compliance or destruction of digital evidence attracts penal consequences under Section 204 IPC / Section 238 BNS. Please provide the footage in standard MP4/AVI format accompanied by a Certificate under Section 63 Bharatiya Sakshya Adhiniyam / Section 65B Indian Evidence Act.`;
  const noticeLines = wrapText(noticeBody, contentWidth - noticeBoxPadding * 2, fontRegular, 8.5);
  const noticeBoxHeight = 16 + noticeLines.length * 11 + noticeBoxPadding * 2;

  page.drawRectangle({
    x: margin,
    y: y - noticeBoxHeight,
    width: contentWidth,
    height: noticeBoxHeight,
    color: rgb(1.0, 0.96, 0.96),
    borderColor: rgb(0.88, 0.2, 0.25),
    borderWidth: 1.5,
  });

  let ny = y - noticeBoxPadding - 10;
  page.drawText(noticeHeader, {
    x: margin + noticeBoxPadding,
    y: ny,
    size: 9,
    font: fontBold,
    color: rgb(0.65, 0.1, 0.15),
  });
  ny -= 13;
  for (const nl of noticeLines) {
    page.drawText(nl, {
      x: margin + noticeBoxPadding,
      y: ny,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.4, 0.08, 0.1),
    });
    ny -= 11;
  }

  y = y - noticeBoxHeight - 16;

  // Signoff & Officer Information
  page.drawText("Your prompt compliance with this statutory requisition will facilitate the administration of justice.", {
    x: margin,
    y,
    size: 9,
    font: fontItalic,
    color: rgb(0.2, 0.2, 0.2),
  });
  y -= 28;

  // Signatory & Stamp Box
  const signY = y;
  // Official Stamp Box
  page.drawRectangle({
    x: margin,
    y: signY - 60,
    width: 80,
    height: 60,
    borderWidth: 1,
    borderColor: rgb(0.7, 0.7, 0.7),
    color: rgb(0.98, 0.98, 0.98),
  });
  page.drawText("OFFICIAL", { x: margin + 18, y: signY - 26, size: 7.5, font: fontBold, color: rgb(0.6, 0.6, 0.6) });
  page.drawText("STAMP", { x: margin + 22, y: signY - 38, size: 7.5, font: fontBold, color: rgb(0.6, 0.6, 0.6) });

  // Officer details
  const offX = margin + 110;
  page.drawText("Sincerely,", { x: offX, y: signY, size: 9.5, font: fontRegular });
  page.drawText(data.officer_name || "Investigating Officer", { x: offX, y: signY - 16, size: 10, font: fontBold });
  page.drawText("Investigating Officer / Sub-Inspector", { x: offX, y: signY - 28, size: 9, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
  page.drawText(data.officer_address || "Local Police Station Jurisdiction", { x: offX, y: signY - 40, size: 9, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
  page.drawText(`Tel: ${data.mobile || "+91-98200XXXXX"} | Email: ${data.email || "police@mahapolice.gov.in"}`, {
    x: offX,
    y: signY - 52,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  });

  return await pdfDoc.save();
}

function cleanAscii(str, fallback = "") {
  if (!str) return fallback;
  return String(str)
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[₹]/g, "Rs. ")
    .replace(/[^\x20-\x7E\t\n\r]/g, "")
    .trim() || fallback;
}

export async function POST(req) {
  try {
    let data;
    try {
      data = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body provided" }, { status: 400 });
    }

    if (!data || typeof data !== "object") {
      return NextResponse.json({ error: "Request payload must be an object" }, { status: 400 });
    }

    // Validate and sanitize fields
    const sanitized = {
      date: cleanAscii(data.date, new Date().toLocaleDateString("en-IN")),
      receiver_name: cleanAscii(data.receiver_name, "The Manager / Security In-Charge"),
      organization: cleanAscii(data.organization, "Surveillance & Security Office"),
      address: cleanAscii(data.address, "Local Incident Jurisdiction, Mumbai"),
      phone: cleanAscii(data.phone, "+91-22-XXXXXXXX"),
      officer_name: cleanAscii(data.officer_name, "Insp. Yogesh Sitaram Raut"),
      officer_address: cleanAscii(data.officer_address, "Borivali Police Station, Mumbai Suburban"),
      court_name: cleanAscii(data.court_name, "Court of Metropolitan Magistrate"),
      court_location: cleanAscii(data.court_location, "Mumbai"),
      cctv_date: cleanAscii(data.cctv_date, "14/03/2026"),
      cctv_time: cleanAscii(data.cctv_time, "18:00 to 21:30 HRS"),
      cctv_location: cleanAscii(data.cctv_location, "Incident Vicinity Surveillance Node"),
      mobile: cleanAscii(data.mobile, "+91-98200XXXXX"),
      email: cleanAscii(data.email, "borivali.ps@mahapolice.gov.in"),
      fir_no: cleanAscii(data.fir_no, "AI_TEST_14_03_0511"),
    };

    console.log(`[CCTV Letter] Generating official requisition PDF for node: "${sanitized.cctv_location}"`);

    // Generate reliable, standard PDF using pdf-lib
    const pdfBytes = await generatePDFWithPdfLib(sanitized);

    const safeFilename = `CCTV_Request_${sanitized.cctv_location.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "Cache-Control": "no-store",
      },
    });

  } catch (err) {
    console.error("PDF Generation Critical Error:", err);
    return NextResponse.json(
      { error: "Failed to generate CCTV Requisition Letter: " + (err.message || "Internal error") },
      { status: 500 }
    );
  }
}
