import { jsPDF } from "jspdf";
import type { Measurement, RoofingBreakdown, CostEstimate } from "@shared/schema";
import { TIER_LABELS, TIER_DESCRIPTIONS } from "@shared/schema";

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

function fmt(n: number) {
  return `$${n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function buildPDF(
  measurement: Measurement,
  breakdown: RoofingBreakdown,
  costEstimates?: CostEstimate[],
  selectedTier?: string
): Promise<jsPDF> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  function checkPage(needed = 20) {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  }

  // ── Header ────────────────────────────────────────────────────────────────
  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, pageWidth, 38, "F");

  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("RoofM8", margin, 16);

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Roof Measurement & Materials Report", margin, 26);

  doc.setFontSize(9);
  doc.text(`Generated: ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`, pageWidth - margin, 26, { align: "right" });

  y = 50;
  doc.setTextColor(0, 0, 0);

  // ── Job summary ───────────────────────────────────────────────────────────
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  doc.text(`Address:`, margin, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text(measurement.address, margin + 28, y);
  y += 7;
  if (measurement.jobId) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(60, 60, 60);
    doc.text(`Job ID:`, margin, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 0, 0);
    doc.text(measurement.jobId, margin + 28, y);
    y += 7;
  }
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  doc.text(`Total Area:`, margin, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text(`${measurement.totalSqFt.toLocaleString()} sq ft`, margin + 28, y);
  y += 7;

  const wasteLabel = breakdown.wasteFactor === 0.15 ? "Hip/Complex 15%" : "Standard 10%";
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  doc.text(`Waste Factor:`, margin, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text(wasteLabel, margin + 28, y);
  y += 14;

  // ── Roof diagram ──────────────────────────────────────────────────────────
  if (measurement.diagramUrl) {
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("Roof Diagram", margin, y);
    y += 6;

    const imageData = await fetchImageAsDataUrl(measurement.diagramUrl);
    if (imageData) {
      try {
        const imgW = contentWidth;
        const imgH = imgW * 0.55;
        checkPage(imgH + 10);
        doc.addImage(imageData, "JPEG", margin, y, imgW, imgH);
        y += imgH + 10;
      } catch {
        y += 4;
      }
    }
  }

  // ── Materials breakdown ───────────────────────────────────────────────────
  checkPage(50);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 64, 175);
  doc.text("Materials Breakdown", margin, y);
  y += 8;

  const matRows = [
    ["Shingles (incl. waste)", `${breakdown.shingleSquaresWithWaste}`, "squares", `(${wasteLabel})`],
    ["Base Shingles (no waste)", `${breakdown.shingleSquares}`, "squares", ""],
    ["Ridge & Hip Cap", `${breakdown.ridgeHipLinFt}`, "linear ft", ""],
    ["Drip Edge", `${breakdown.dripEdgeLinFt}`, "linear ft", ""],
    ["Starter Shingles", `${breakdown.starterBundles}`, "bundles", `(${breakdown.starterLinFt} lin ft)`],
    ["Step Flashing", `${breakdown.stepFlashingLinFt}`, "linear ft", ""],
  ];

  const colW = [65, 28, 30, 47];
  const headers = ["Material", "Qty", "Unit", "Notes"];

  doc.setFontSize(9);
  doc.setFillColor(230, 236, 255);
  doc.rect(margin, y - 4, contentWidth, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 64, 175);
  let xp = margin + 3;
  headers.forEach((h, i) => { doc.text(h, xp, y + 2); xp += colW[i]; });
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  matRows.forEach((row, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 249, 255);
      doc.rect(margin, y - 3, contentWidth, 8, "F");
    }
    xp = margin + 3;
    row.forEach((cell, i) => { doc.text(cell, xp, y + 2); xp += colW[i]; });
    y += 8;
  });
  y += 6;

  // ── Pipe boots ────────────────────────────────────────────────────────────
  if (breakdown.pipeBoots.length > 0) {
    checkPage(40);
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("Pipe Boots", margin, y);
    y += 8;

    doc.setFontSize(9);
    doc.setFillColor(230, 236, 255);
    doc.rect(margin, y - 4, contentWidth, 9, "F");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("Size", margin + 3, y + 2);
    doc.text("Quantity", margin + 53, y + 2);
    y += 10;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    breakdown.pipeBoots.forEach((boot, idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(248, 249, 255);
        doc.rect(margin, y - 3, contentWidth, 8, "F");
      }
      doc.text(boot.size, margin + 3, y + 2);
      doc.text(String(boot.quantity), margin + 53, y + 2);
      y += 8;
    });
    const total = breakdown.pipeBoots.reduce((s, b) => s + b.quantity, 0);
    doc.setFont("helvetica", "bold");
    doc.text("Total boots", margin + 3, y + 2);
    doc.text(String(total), margin + 53, y + 2);
    y += 12;
  }

  // ── Cost estimate (Good / Better / Best) ─────────────────────────────────
  if (costEstimates && costEstimates.length > 0) {
    checkPage(60);
    doc.addPage();
    y = margin;

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("Materials Cost Estimate", margin, y);
    y += 6;
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(120, 120, 120);
    doc.text("Estimates are for materials only. Labour, disposal, and GST not included.", margin, y);
    y += 10;

    const tierColors: Record<string, [number, number, number]> = {
      good: [34, 197, 94],
      better: [59, 130, 246],
      best: [168, 85, 247],
    };

    for (const estimate of costEstimates) {
      const isSelected = estimate.tier === selectedTier;
      const [r, g, b] = tierColors[estimate.tier] ?? [100, 100, 100];

      checkPage(50);

      // Tier header
      doc.setFillColor(r, g, b);
      doc.rect(margin, y - 4, contentWidth, 12, "F");
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(255, 255, 255);
      doc.text(`${TIER_LABELS[estimate.tier as keyof typeof TIER_LABELS] ?? estimate.tier} — ${TIER_DESCRIPTIONS[estimate.tier as keyof typeof TIER_DESCRIPTIONS] ?? ""}${isSelected ? " ★ Selected" : ""}`, margin + 4, y + 4);
      y += 16;

      // Line items
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(0, 0, 0);
      estimate.lines.forEach((line, idx) => {
        if (idx % 2 === 0) {
          doc.setFillColor(248, 249, 255);
          doc.rect(margin, y - 3, contentWidth, 8, "F");
        }
        doc.text(line.material, margin + 3, y + 2);
        doc.text(`${line.qty} ${line.unit}`, margin + 75, y + 2);
        doc.text(fmt(line.unitPrice), margin + 115, y + 2);
        doc.text(fmt(line.total), margin + 145, y + 2);
        y += 8;
      });

      // Subtotal
      doc.setFillColor(r, g, b);
      doc.rect(margin, y - 2, contentWidth, 9, "F");
      doc.setFont("helvetica", "bold");
      doc.setTextColor(255, 255, 255);
      doc.text("Total Materials Cost (ex GST)", margin + 3, y + 4);
      doc.text(fmt(estimate.subtotal), margin + 145, y + 4);
      y += 14;
    }
  }

  // ── Footer ────────────────────────────────────────────────────────────────
  checkPage(15);
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.4);
  doc.line(margin, y, margin + contentWidth, y);
  y += 6;
  doc.setFontSize(7);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(150, 150, 150);
  doc.text(
    "RoofM8 — Measurements from Google Solar API satellite data. Always verify on-site before ordering materials.",
    margin, y
  );

  return doc;
}

export async function generatePDF(
  measurement: Measurement,
  breakdown: RoofingBreakdown,
  costEstimates?: CostEstimate[],
  selectedTier?: string
): Promise<void> {
  const doc = await buildPDF(measurement, breakdown, costEstimates, selectedTier);
  const filename = `RoofM8-${(measurement.jobId ?? measurement.address).replace(/[^a-zA-Z0-9]/g, "-")}.pdf`;
  doc.save(filename);
}

export async function generatePDFBase64(
  measurement: Measurement,
  breakdown: RoofingBreakdown,
  costEstimates?: CostEstimate[],
  selectedTier?: string
): Promise<string> {
  const doc = await buildPDF(measurement, breakdown, costEstimates, selectedTier);
  return doc.output("datauristring").split(",")[1];
}
