import { jsPDF } from "jspdf";
import type { Measurement, RoofingBreakdown } from "@shared/schema";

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

async function buildPDF(measurement: Measurement, breakdown: RoofingBreakdown): Promise<jsPDF> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("Roofing Materials Report", margin, y);
  y += 12;

  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(1);
  doc.line(margin, y, margin + contentWidth, y);
  y += 12;

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text(`Address: ${measurement.address}`, margin, y);
  y += 7;
  if (measurement.jobId) {
    doc.text(`Job ID: ${measurement.jobId}`, margin, y);
    y += 7;
  }
  doc.text(`Total Roof Area: ${measurement.totalSqFt.toLocaleString()} sq ft`, margin, y);
  y += 7;
  doc.text(`Date: ${measurement.createdAt ? new Date(measurement.createdAt).toLocaleDateString() : new Date().toLocaleDateString()}`, margin, y);
  y += 12;

  if (measurement.diagramUrl) {
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 0, 0);
    doc.text("Roof Diagram", margin, y);
    y += 6;

    const imageData = await fetchImageAsDataUrl(measurement.diagramUrl);
    if (imageData) {
      try {
        const imgWidth = contentWidth;
        const imgHeight = imgWidth * 0.6;
        doc.addImage(imageData, "JPEG", margin, y, imgWidth, imgHeight);
        y += imgHeight + 8;
      } catch {
        doc.setFontSize(9);
        doc.setFont("helvetica", "italic");
        doc.setTextColor(150, 150, 150);
        doc.text("(Roof diagram image could not be embedded)", margin, y);
        y += 8;
      }
    } else {
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(150, 150, 150);
      doc.text("(Roof diagram image unavailable)", margin, y);
      y += 8;
    }
  }

  if (y > 220) {
    doc.addPage();
    y = margin;
  }

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text("Materials Breakdown", margin, y);
  y += 10;

  const wasteLabel = breakdown.wasteFactor === 0.15 ? "Hip/Complex 15%" : "Standard 10%";

  const rows = [
    ["Shingles", `${breakdown.shingleSquaresWithWaste}`, "squares", `(${wasteLabel} waste applied)`],
    ["Base Shingles (no waste)", `${breakdown.shingleSquares}`, "squares", ""],
    ["Ridge & Hip Cap", `${breakdown.ridgeHipLinFt}`, "linear ft", ""],
    ["Drip Edge", `${breakdown.dripEdgeLinFt}`, "linear ft", ""],
    ["Starter Shingles", `${breakdown.starterBundles}`, "bundles", `(${breakdown.starterLinFt} lin ft)`],
    ["Step Flashing", `${breakdown.stepFlashingLinFt}`, "linear ft", ""],
  ];

  doc.setFontSize(10);
  const colWidths = [55, 30, 30, 55];
  const headers = ["Material", "Value", "Unit", "Notes"];

  doc.setFillColor(240, 240, 245);
  doc.rect(margin, y - 4, contentWidth, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(50, 50, 50);
  let xPos = margin + 3;
  headers.forEach((h, i) => {
    doc.text(h, xPos, y + 2);
    xPos += colWidths[i];
  });
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  rows.forEach((row) => {
    xPos = margin + 3;
    row.forEach((cell, i) => {
      doc.text(cell, xPos, y + 2);
      xPos += colWidths[i];
    });
    y += 8;
  });

  y += 8;

  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Pipe Boots", margin, y);
  y += 8;

  if (breakdown.pipeBoots.length > 0) {
    doc.setFontSize(10);
    doc.setFillColor(240, 240, 245);
    doc.rect(margin, y - 4, contentWidth, 9, "F");
    doc.setTextColor(50, 50, 50);
    doc.text("Size", margin + 3, y + 2);
    doc.text("Quantity", margin + 53, y + 2);
    y += 10;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    breakdown.pipeBoots.forEach((boot) => {
      doc.text(boot.size, margin + 3, y + 2);
      doc.text(String(boot.quantity), margin + 53, y + 2);
      y += 8;
    });

    const total = breakdown.pipeBoots.reduce((sum, b) => sum + b.quantity, 0);
    doc.setFont("helvetica", "bold");
    doc.text("Total", margin + 3, y + 2);
    doc.text(String(total), margin + 53, y + 2);
    y += 10;
  } else {
    doc.setFontSize(10);
    doc.setFont("helvetica", "italic");
    doc.text("No pipe boots configured", margin + 3, y + 2);
    y += 10;
  }

  y += 5;
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.5);
  doc.line(margin, y, margin + contentWidth, y);
  y += 8;

  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(150, 150, 150);
  doc.text("Generated by RoofMeasure Pro - Roof measurement data sourced from Google Solar API", margin, y);

  return doc;
}

export async function generatePDF(measurement: Measurement, breakdown: RoofingBreakdown): Promise<void> {
  const doc = await buildPDF(measurement, breakdown);
  const filename = `roofing-report-${measurement.address.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}.pdf`;
  doc.save(filename);
}

export async function generatePDFBase64(measurement: Measurement, breakdown: RoofingBreakdown): Promise<string> {
  const doc = await buildPDF(measurement, breakdown);
  return doc.output("datauristring").split(",")[1];
}
