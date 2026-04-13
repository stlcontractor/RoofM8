import type { Measurement, RoofingBreakdown, CompanySettings } from "@shared/schema";
import { materialPresetsData } from "@shared/schema";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function sendReportEmail(
  to: string,
  measurement: Measurement,
  shareUrl: string,
  company?: Partial<CompanySettings>,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log("RESEND_API_KEY not configured — skipping email delivery");
    return false;
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  const breakdown = measurement.roofingBreakdown as RoofingBreakdown | undefined;
  const companyName = company?.companyName || "Skywalk";

  const html = buildReportEmailHtml(measurement, breakdown, shareUrl, companyName, company);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${companyName} <${fromEmail}>`,
        to: [to],
        subject: `Your Roof Measurement Report — ${measurement.address}`,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Resend API error:", res.status, errText);
      return false;
    }

    console.log(`Report email sent to ${to} for measurement #${measurement.id}`);
    return true;
  } catch (err) {
    console.error("Failed to send email:", err);
    return false;
  }
}

function buildReportEmailHtml(
  measurement: Measurement,
  breakdown: RoofingBreakdown | undefined,
  shareUrl: string,
  companyName: string,
  company?: Partial<CompanySettings>,
): string {
  const presetId = breakdown?.materialPreset || "asphalt_shingle";
  const preset = materialPresetsData[presetId as keyof typeof materialPresetsData] || materialPresetsData.asphalt_shingle;

  const materials = breakdown
    ? [
        { label: `${preset.label} (incl. waste)`, value: `${breakdown.coverageUnitsWithWaste ?? breakdown.shingleSquaresWithWaste} ${preset.unitNamePlural}` },
        { label: "Ridge & Hip Cap", value: `${breakdown.ridgeHipLinFt} lin ft` },
        { label: "Drip Edge", value: `${breakdown.dripEdgeLinFt} lin ft` },
        ...(presetId === "asphalt_shingle"
          ? [{ label: "Starter Shingles", value: `${breakdown.starterLinFt} lin ft (${breakdown.starterBundles} bundles)` }]
          : []),
        ...(breakdown.stepFlashingLinFt > 0
          ? [{ label: "Step Flashing", value: `${breakdown.stepFlashingLinFt} lin ft` }]
          : []),
      ]
    : [];

  const materialsRows = materials
    .map(
      (m) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #eee;color:#555;">${m.label}</td><td style="padding:8px 12px;border-bottom:1px solid #eee;font-weight:600;text-align:right;">${m.value}</td></tr>`,
    )
    .join("");

  const contactLines: string[] = [];
  if (company?.phone) contactLines.push(escapeHtml(company.phone));
  if (company?.contactEmail) contactLines.push(escapeHtml(company.contactEmail));

  const safeCompanyName = escapeHtml(companyName);
  const safeAddress = escapeHtml(measurement.address);
  const safeShareUrl = escapeHtml(shareUrl);

  const satelliteSection = measurement.diagramUrl
    ? `<div style="margin-bottom:24px;border-radius:8px;overflow:hidden;">
        <img src="${escapeHtml(measurement.diagramUrl)}" alt="Satellite roof view" style="width:100%;max-width:536px;height:auto;display:block;border-radius:8px;" />
      </div>`
    : "";

  const materialTypeBadge = `<div style="margin-bottom:16px;">
    <span style="display:inline-block;background:#eef2ff;color:#4338ca;padding:4px 12px;border-radius:16px;font-size:12px;font-weight:600;">${escapeHtml(preset.label)}</span>
  </div>`;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f7fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:600px;margin:0 auto;padding:20px;">
    <div style="background:linear-gradient(135deg,#1e40af,#4338ca);border-radius:12px 12px 0 0;padding:24px 32px;color:white;">
      <h1 style="margin:0;font-size:22px;">${safeCompanyName}</h1>
      <p style="margin:4px 0 0;opacity:0.85;font-size:13px;">Roof Measurement Report</p>
    </div>

    <div style="background:white;padding:32px;border-radius:0 0 12px 12px;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
      <h2 style="margin:0 0 4px;font-size:18px;color:#1e293b;">${safeAddress}</h2>
      <p style="margin:0 0 24px;color:#64748b;font-size:13px;">Measured ${measurement.createdAt ? new Date(measurement.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "today"}</p>

      ${satelliteSection}

      <div style="margin-bottom:24px;">
        <!--[if mso]><table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%"><tr><td width="50%" valign="top"><![endif]-->
        <div style="display:inline-block;width:48%;vertical-align:top;text-align:center;background:#f0f4ff;border-radius:8px;padding:16px;box-sizing:border-box;">
          <div style="font-size:24px;font-weight:700;color:#1e40af;">${measurement.totalSqFt.toLocaleString()}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">Total sq ft</div>
        </div>
        <!--[if mso]></td><td width="50%" valign="top"><![endif]-->
        ${breakdown ? `<div style="display:inline-block;width:48%;vertical-align:top;text-align:center;background:#f0f4ff;border-radius:8px;padding:16px;margin-left:2%;box-sizing:border-box;">
          <div style="font-size:24px;font-weight:700;color:#1e40af;">${breakdown.coverageUnitsWithWaste ?? breakdown.shingleSquaresWithWaste}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(preset.unitNamePlural)} (w/ waste)</div>
        </div>` : ""}
        <!--[if mso]></td></tr></table><![endif]-->
      </div>

      ${materials.length > 0 ? `
      ${materialTypeBadge}
      <h3 style="margin:0 0 12px;font-size:14px;color:#1e293b;">Materials Estimate</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;" role="presentation">
        ${materialsRows}
      </table>` : ""}

      <div style="text-align:center;margin:24px 0;">
        <a href="${safeShareUrl}" style="display:inline-block;background:#1e40af;color:white;text-decoration:none;padding:12px 32px;border-radius:8px;font-weight:600;font-size:14px;">View Full Report</a>
      </div>

      <p style="margin:24px 0 0;font-size:11px;color:#94a3b8;text-align:center;">
        Measurements powered by satellite data. Always verify on-site before ordering materials.
        ${contactLines.length > 0 ? `<br>${contactLines.join(" &middot; ")}` : ""}
      </p>
    </div>
  </div>
</body>
</html>`;
}
