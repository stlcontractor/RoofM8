import { jsPDF } from "jspdf";
import type { Measurement, RoofingBreakdown, CompanySettings, RoofGeometry, MaterialPresetName } from "@shared/schema";
import { materialPresetsData } from "@shared/schema";

async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function fetchCompanySettings(): Promise<Partial<CompanySettings>> {
  try {
    const r = await fetch("/api/public/company");
    if (!r.ok) return {};
    return await r.json();
  } catch {
    return {};
  }
}

function hexToRgb(hex: string): [number, number, number] | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  return [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)];
}

async function buildPDF(
  measurement: Measurement,
  breakdown: RoofingBreakdown,
  company: Partial<CompanySettings> = {}
): Promise<jsPDF> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const brandRgb = company.brandColor ? hexToRgb(company.brandColor) : null;
  const headerR = brandRgb ? brandRgb[0] : 30;
  const headerG = brandRgb ? brandRgb[1] : 64;
  const headerB = brandRgb ? brandRgb[2] : 175;

  function checkPage(needed = 20) {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  }

  // ── Header bar ─────────────────────────────────────────────────────────────
  doc.setFillColor(headerR, headerG, headerB);
  doc.rect(0, 0, pageWidth, 48, "F");

  const hasCompany = !!(company.companyName);
  const hasLogo = !!(company.logoUrl);

  let textStartX = margin;
  if (hasLogo) {
    try {
      const logoSize = 28;
      let imgFormat = "PNG";
      const mimeMatch = company.logoUrl!.match(/^data:image\/(png|jpe?g|webp);/i);
      if (mimeMatch) {
        const mime = mimeMatch[1].toLowerCase();
        if (mime === "jpeg" || mime === "jpg") imgFormat = "JPEG";
        else if (mime === "png") imgFormat = "PNG";
        else if (mime === "webp") imgFormat = "WEBP";
      }
      doc.addImage(company.logoUrl!, imgFormat, margin, 6, logoSize, logoSize);
      textStartX = margin + logoSize + 6;
    } catch {
      textStartX = margin;
    }
  }

  doc.setFontSize(hasCompany ? 20 : 24);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text(hasCompany ? company.companyName! : "Skywalk", textStartX, 16);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(hasCompany ? "Powered by Skywalk" : "Roof Measurement & Materials Quote", textStartX, 26);

  // Right: company contact info
  const dateStr = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
  const rightLines: string[] = [];
  if (company.phone) rightLines.push(`Phone: ${company.phone}`);
  if (company.abn) rightLines.push(`ABN: ${company.abn}`);
  if (company.licenseNumber) rightLines.push(`Lic: ${company.licenseNumber}`);
  if (company.contactEmail) rightLines.push(company.contactEmail);
  rightLines.push(`Generated: ${dateStr}`);

  doc.setFontSize(8.5);
  let ry = 12;
  for (const line of rightLines) {
    doc.text(line, pageWidth - margin, ry, { align: "right" });
    ry += 7;
  }

  y = 58;
  doc.setTextColor(0, 0, 0);

  // ── Job info block ─────────────────────────────────────────────────────────
  const hasValidImageryDate = !!(measurement.imageryDate && !isNaN(new Date(measurement.imageryDate + "T00:00:00").getTime()));
  const wastePercent = Math.round((breakdown.wasteFactor ?? 0.10) * 100);
  const wasteLabel = `${wastePercent}%`;
  const presetId = breakdown.materialPreset as MaterialPresetName | undefined;
  const presetLabel = presetId && materialPresetsData[presetId] ? materialPresetsData[presetId].label : "Asphalt Shingle";
  
  const jobBlockHeight = 23 + (measurement.jobId ? 7 : 0) + (hasValidImageryDate ? 7 : 0) + 7 + 7; // Base + ID + Imagery + Material + Waste
  doc.setFillColor(245, 247, 255);
  doc.roundedRect(margin, y - 5, contentWidth, jobBlockHeight, 3, 3, "F");

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(headerR, headerG, headerB);
  doc.text("JOB DETAILS", margin + 4, y + 1);
  y += 8;

  const labelX = margin + 4;
  const valueX = margin + 40;

  function infoRow(label: string, value: string) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(9);
    doc.text(label, labelX, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 0, 0);
    doc.text(value, valueX, y);
    y += 7;
  }

  infoRow("Address:", measurement.address);
  if (measurement.jobId) infoRow("Job ID:", measurement.jobId);
  if (measurement.imageryDate && !isNaN(new Date(measurement.imageryDate + "T00:00:00").getTime())) {
    const imgDate = new Date(measurement.imageryDate + "T00:00:00");
    infoRow("Imagery Date:", imgDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }));
  }
  infoRow("Material:", presetLabel);
  infoRow("Waste Factor:", wasteLabel);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  const caution = doc.splitTextToSize(
    "Planning only. Verify roof area on site. Edge lengths, penetrations and edge-based materials are allowances, not aerial measurements.",
    pageWidth - 2 * margin - 8,
  );
  checkPage(caution.length * 5 + 4);
  doc.text(caution, labelX, y);
  y += caution.length * 5;


  y += 8;

  // ── Roof diagram ───────────────────────────────────────────────────────────
  if (measurement.diagramUrl) {
    checkPage(80);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(headerR, headerG, headerB);
    doc.text("Satellite Roof View", margin, y);
    doc.setDrawColor(headerR, headerG, headerB);
    doc.setLineWidth(0.5);
    doc.line(margin, y + 2, margin + contentWidth, y + 2);
    y += 8;

    const imageData = await fetchImageAsDataUrl(measurement.diagramUrl);
    if (imageData) {
      try {
        const imgW = contentWidth;
        const imgH = imgW * 0.5;
        checkPage(imgH + 8);
        doc.addImage(imageData, "JPEG", margin, y, imgW, imgH);
        y += imgH + 10;
      } catch {
        y += 4;
      }
    }
  }

  // ── Quote summary highlight boxes ──────────────────────────────────────────
  checkPage(60);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(headerR, headerG, headerB);
  doc.text("Quote Summary", margin, y);
  doc.setDrawColor(headerR, headerG, headerB);
  doc.setLineWidth(0.5);
  doc.line(margin, y + 2, margin + contentWidth, y + 2);
  y += 10;

  const boxW = (contentWidth - 6) / 2;
  const presetData = presetId && materialPresetsData[presetId] ? materialPresetsData[presetId] : materialPresetsData.asphalt_shingle;
  const summaryItems = [
    { label: `${presetLabel} (incl. waste)`, value: `${breakdown.coverageUnitsWithWaste ?? breakdown.shingleSquaresWithWaste}`, unit: presetData.unitNamePlural },
    { label: breakdown.ridgeCapType ?? "Ridge & Hip Cap", value: `${breakdown.ridgeHipLinFt}`, unit: "lin ft" },
    { label: "Drip Edge", value: `${breakdown.dripEdgeLinFt}`, unit: "lin ft" },
    ...(presetId === "asphalt_shingle" || !presetId ? [{ label: "Starter Shingles", value: `${breakdown.starterLinFt}`, unit: "lin ft" }] : []),
  ];

  let boxX = margin;
  for (let i = 0; i < summaryItems.length; i++) {
    const item = summaryItems[i];
    if (i % 2 === 0) {
      boxX = margin;
      if (i > 0) y += 22;
    } else {
      boxX = margin + boxW + 6;
    }
    doc.setFillColor(235, 241, 255);
    doc.roundedRect(boxX, y - 3, boxW, 18, 2, 2, "F");
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80, 80, 120);
    doc.text(item.label.toUpperCase(), boxX + 4, y + 3);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(headerR, headerG, headerB);
    doc.text(`${item.value}`, boxX + 4, y + 12);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 120);
    doc.text(item.unit, boxX + 4 + doc.getTextWidth(`${item.value}`) + 2, y + 12);
  }
  y += 26;

  if (presetId === "asphalt_shingle" || !presetId) {
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(100, 100, 100);
    doc.text(`Starter shingles: ${breakdown.starterBundles} bundle${breakdown.starterBundles !== 1 ? "s" : ""} (${breakdown.starterLinFt} lin ft @ 105 lin ft/bundle)`, margin, y);
    y += 10;
  }

  // ── Full materials table ───────────────────────────────────────────────────
  checkPage(70);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(headerR, headerG, headerB);
  doc.text("Full Materials List", margin, y);
  doc.setDrawColor(headerR, headerG, headerB);
  doc.setLineWidth(0.5);
  doc.line(margin, y + 2, margin + contentWidth, y + 2);
  y += 10;

  const colW = [75, 30, 35, 30];
  const headers = ["Material", "Qty", "Unit", "Notes"];

  doc.setFontSize(9);
  doc.setFillColor(headerR, headerG, headerB);
  doc.rect(margin, y - 4, contentWidth, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  let xp = margin + 3;
  headers.forEach((h, i) => { doc.text(h, xp, y + 2); xp += colW[i]; });
  y += 10;

  const matRows: [string, string, string, string][] = [
    [`${presetLabel} (incl. waste)`, `${breakdown.coverageUnitsWithWaste ?? breakdown.shingleSquaresWithWaste}`, presetData.unitNamePlural, `${wasteLabel} waste`],
    ...(presetId === "asphalt_shingle" || !presetId ? [["Underlayment", `${breakdown.shingleSquares}`, "squares", "Base area"] as [string, string, string, string]] : []),
    [breakdown.ridgeCapType ?? "Ridge & Hip Cap", `${breakdown.ridgeHipLinFt}`, "lin ft", ""],
    ["Drip Edge", `${breakdown.dripEdgeLinFt}`, "lin ft", "Eave perimeter"],
    ...(presetId === "asphalt_shingle" || !presetId ? [["Starter Shingles", `${breakdown.starterLinFt}`, "lin ft", `${breakdown.starterBundles} bundles`] as [string, string, string, string]] : []),
  ];
  if (breakdown.stepFlashingLinFt > 0) {
    matRows.push(["Step Flashing", `${breakdown.stepFlashingLinFt}`, "lin ft", "Wall intersections"]);
  }

  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  matRows.forEach((row, idx) => {
    checkPage(12);
    if (idx % 2 === 0) {
      doc.setFillColor(245, 247, 255);
      doc.rect(margin, y - 3, contentWidth, 9, "F");
    }
    xp = margin + 3;
    row.forEach((cell, i) => { doc.setFontSize(i === 0 ? 9 : 9); doc.text(cell, xp, y + 2); xp += colW[i]; });
    y += 9;
  });
  y += 4;

  // ── Pipe boots ─────────────────────────────────────────────────────────────
  if (breakdown.pipeBoots && breakdown.pipeBoots.length > 0) {
    checkPage(40);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(headerR, headerG, headerB);
    doc.text("Pipe Boots", margin, y);
    doc.setDrawColor(headerR, headerG, headerB);
    doc.setLineWidth(0.5);
    doc.line(margin, y + 2, margin + contentWidth, y + 2);
    y += 10;

    doc.setFontSize(9);
    doc.setFillColor(headerR, headerG, headerB);
    doc.rect(margin, y - 4, contentWidth, 10, "F");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("Size", margin + 3, y + 2);
    doc.text("Quantity", margin + 60, y + 2);
    y += 10;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    breakdown.pipeBoots.forEach((boot, idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(245, 247, 255);
        doc.rect(margin, y - 3, contentWidth, 9, "F");
      }
      doc.text(boot.size, margin + 3, y + 2);
      doc.text(String(boot.quantity), margin + 60, y + 2);
      y += 9;
    });

    const total = breakdown.pipeBoots.reduce((s, b) => s + b.quantity, 0);
    doc.setFont("helvetica", "bold");
    doc.setFillColor(220, 230, 255);
    doc.rect(margin, y - 2, contentWidth, 9, "F");
    doc.setTextColor(headerR, headerG, headerB);
    doc.text("Total", margin + 3, y + 4);
    doc.text(String(total), margin + 60, y + 4);
    y += 14;
  }

  // ── Linear Measurements table ────────────────────────────────────────────
  const geo = measurement.roofGeometry as RoofGeometry | null;
  if (geo) {
    checkPage(60);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(headerR, headerG, headerB);
    doc.text("Linear Measurements", margin, y);
    doc.setDrawColor(headerR, headerG, headerB);
    doc.setLineWidth(0.5);
    doc.line(margin, y + 2, margin + contentWidth, y + 2);
    y += 10;

    const linColW = [60, 40, 70];
    const linHeaders = ["Edge Type", "Length", "Use"];

    doc.setFontSize(9);
    doc.setFillColor(headerR, headerG, headerB);
    doc.rect(margin, y - 4, contentWidth, 10, "F");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    let lxp = margin + 3;
    linHeaders.forEach((h, i) => { doc.text(h, lxp, y + 2); lxp += linColW[i]; });
    y += 10;

    const linRows: [string, string, string][] = [
      ["Ridge", `${geo.ridgeLinFt ?? 0} lin ft`, "Ridge cap shingles"],
      ["Hip", `${geo.hipLinFt ?? 0} lin ft`, "Hip cap / flashing"],
      ["Valley", `${geo.valleyLinFt ?? 0} lin ft`, "Valley flashing"],
      ["Eave", `${geo.eavePerimeterLinFt ?? 0} lin ft`, "Gutters / drip edge"],
      ["Rake", `${geo.rakeLinFt ?? 0} lin ft`, "Rake trim / drip edge"],
    ];

    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    linRows.forEach((row, idx) => {
      checkPage(12);
      if (idx % 2 === 0) {
        doc.setFillColor(245, 247, 255);
        doc.rect(margin, y - 3, contentWidth, 9, "F");
      }
      lxp = margin + 3;
      row.forEach((cell, i) => { doc.setFontSize(9); doc.text(cell, lxp, y + 2); lxp += linColW[i]; });
      y += 9;
    });
    y += 6;
  }

  // ── Roof Faces breakdown ──────────────────────────────────────────────────
  const pitchData = measurement.pitchData as Array<{ side: string; pitch: number; areaSqFt?: number }>;
  if (pitchData && pitchData.length > 0) {
    checkPage(20 + pitchData.length * 9);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(headerR, headerG, headerB);
    doc.text("Roof Faces", margin, y);
    doc.setDrawColor(headerR, headerG, headerB);
    doc.setLineWidth(0.5);
    doc.line(margin, y + 2, margin + contentWidth, y + 2);
    y += 10;

    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60, 60, 60);
    doc.text("Face", margin + 3, y + 2);
    doc.text("Area", margin + 60, y + 2);
    doc.text("Pitch", margin + 100, y + 2);
    doc.text("Factor", margin + 130, y + 2);
    y += 9;

    doc.setFontSize(9);
    pitchData.forEach((p, idx) => {
      checkPage(9);
      if (idx % 2 === 0) {
        doc.setFillColor(245, 247, 255);
        doc.rect(margin, y - 3, contentWidth, 9, "F");
      }
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80, 80, 80);
      doc.text(p.side, margin + 3, y + 2);
      doc.text(p.areaSqFt != null ? `${p.areaSqFt.toLocaleString()} sq ft` : "—", margin + 60, y + 2);
      doc.text(`${p.pitch}°`, margin + 100, y + 2);
      const factor = (1 / Math.cos(p.pitch * (Math.PI / 180))).toFixed(2);
      doc.text(`${factor}x`, margin + 130, y + 2);
      y += 9;
    });
    y += 6;
  }

  // ── Roof stats ─────────────────────────────────────────────────────────────
  checkPage(35);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(headerR, headerG, headerB);
  doc.text("Roof Statistics", margin, y);
  doc.setDrawColor(headerR, headerG, headerB);
  doc.setLineWidth(0.5);
  doc.line(margin, y + 2, margin + contentWidth, y + 2);
  y += 10;

  doc.setFontSize(9);
  const statRows: [string, string][] = [
    ["Total Roof Area", `${measurement.totalSqFt.toLocaleString()} sq ft (${breakdown.shingleSquares} squares)`],
    [`${presetLabel} Required (with waste)`, `${breakdown.coverageUnitsWithWaste ?? breakdown.shingleSquaresWithWaste} ${presetData.unitNamePlural}`],
  ];

  statRows.forEach((row, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(245, 247, 255);
      doc.rect(margin, y - 3, contentWidth, 9, "F");
    }
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80, 80, 80);
    doc.text(row[0], margin + 3, y + 2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 0, 0);
    doc.text(row[1], margin + 80, y + 2);
    y += 9;
  });
  y += 6;

  // ── Footer ─────────────────────────────────────────────────────────────────
  checkPage(15);
  doc.setDrawColor(200, 210, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, y, margin + contentWidth, y);
  y += 6;
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(140, 140, 160);
  const footerCompany = company.companyName ? `${company.companyName} · ` : "";
  doc.text(
    `${footerCompany}Roof measurements via Google Solar API satellite data. Always verify on-site before ordering materials.`,
    margin, y, { maxWidth: contentWidth }
  );

  return doc;
}

export async function generatePDF(measurement: Measurement, breakdown: RoofingBreakdown, companyOverride?: Partial<CompanySettings>): Promise<void> {
  const company = companyOverride ?? await fetchCompanySettings();
  const doc = await buildPDF(measurement, breakdown, company);
  const filename = `Skywalk-${(measurement.jobId ?? measurement.address).replace(/[^a-zA-Z0-9]/g, "-")}.pdf`;
  doc.save(filename);
}

export async function generatePDFBase64(measurement: Measurement, breakdown: RoofingBreakdown, companyOverride?: Partial<CompanySettings>): Promise<string> {
  const company = companyOverride ?? await fetchCompanySettings();
  const doc = await buildPDF(measurement, breakdown, company);
  return doc.output("datauristring").split(",")[1];
}
