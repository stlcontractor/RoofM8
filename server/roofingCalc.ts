import type { RoofGeometry, RoofingBreakdown, PipeBoot, CostEstimate, CostLine, MaterialPrice } from "@shared/schema";
import type { PricingTier, MaterialKey } from "@shared/schema";

const STARTER_SHINGLES_PER_BUNDLE_LIN_FT = 105;

export function calculateRoofingBreakdown(
  geometry: RoofGeometry,
  wasteFactor: number = 0.10
): RoofingBreakdown {
  const shingleSquares = Math.round((geometry.totalAreaSqFt / 100) * 100) / 100;
  const shingleSquaresWithWaste = Math.round(shingleSquares * (1 + wasteFactor) * 100) / 100;

  const ridgeHipLinFt = geometry.ridgeLinFt + geometry.hipLinFt;
  const dripEdgeLinFt = geometry.eavePerimeterLinFt;
  const starterLinFt = geometry.eavePerimeterLinFt;
  const starterBundles = Math.ceil(starterLinFt / STARTER_SHINGLES_PER_BUNDLE_LIN_FT);

  const pipeBoots = estimatePipeBoots(geometry.totalAreaSqFt);
  const stepFlashingLinFt = geometry.wallIntersectionLinFt;

  return {
    shingleSquares,
    wasteFactor,
    shingleSquaresWithWaste,
    ridgeHipLinFt,
    dripEdgeLinFt,
    starterLinFt,
    starterBundles,
    pipeBoots,
    stepFlashingLinFt,
  };
}

function estimatePipeBoots(totalAreaSqFt: number): PipeBoot[] {
  const baseCount = Math.max(2, Math.round(totalAreaSqFt / 800));
  const boots: PipeBoot[] = [];
  if (baseCount >= 1) boots.push({ size: '2"', quantity: Math.ceil(baseCount * 0.4) });
  if (baseCount >= 2) boots.push({ size: '3"', quantity: Math.ceil(baseCount * 0.3) });
  if (baseCount >= 1) boots.push({ size: '1½"', quantity: Math.ceil(baseCount * 0.2) });
  if (baseCount >= 3) boots.push({ size: '4"', quantity: Math.max(1, Math.ceil(baseCount * 0.1)) });
  return boots;
}

export function recalculateWithWaste(
  breakdown: RoofingBreakdown,
  newWasteFactor: number
): RoofingBreakdown {
  return {
    ...breakdown,
    wasteFactor: newWasteFactor,
    shingleSquaresWithWaste: Math.round(breakdown.shingleSquares * (1 + newWasteFactor) * 100) / 100,
  };
}

// ── Roof complexity detection ──────────────────────────────────────────────
// Examines pitch angles across segments to determine if the roof is hip/complex
// (multiple distinct pitches) or simple (one or two pitches).
export function detectRoofComplexity(geometry: RoofGeometry): { isComplex: boolean; suggestedWaste: number; reason: string } {
  const segments = geometry.segments ?? [];
  if (segments.length === 0) {
    return { isComplex: false, suggestedWaste: 0.10, reason: "No segment data available" };
  }

  const pitches = segments.map((s) => Math.round(s.pitchDegrees));
  const uniquePitches = new Set(pitches);
  const hipFt = geometry.hipLinFt ?? 0;
  const ridgeFt = geometry.ridgeLinFt ?? 1;
  const hipRidgeRatio = hipFt / ridgeFt;

  // Complex roof indicators: multiple distinct pitches, high hip-to-ridge ratio
  const isComplex = uniquePitches.size >= 3 || hipRidgeRatio > 0.5;

  const suggestedWaste = isComplex ? 0.15 : 0.10;
  const reason = isComplex
    ? `${uniquePitches.size} distinct pitch angles detected — hip/complex layout`
    : "Uniform pitch detected — standard gable/simple layout";

  return { isComplex, suggestedWaste, reason };
}

// ── Cost estimation ────────────────────────────────────────────────────────
// Calculates materials cost per tier based on the roofing breakdown and
// stored material prices.
export function calculateCostEstimate(
  breakdown: RoofingBreakdown,
  priceRows: MaterialPrice[],
  tier: PricingTier
): CostEstimate {
  // Build a lookup map for this tier
  const priceMap: Partial<Record<MaterialKey, number>> = {};
  for (const row of priceRows) {
    if (row.tier === tier) {
      priceMap[row.material as MaterialKey] = row.pricePerUnit;
    }
  }

  function price(key: MaterialKey): number {
    return priceMap[key] ?? 0;
  }

  const totalPipeBoots = breakdown.pipeBoots.reduce((s, b) => s + b.quantity, 0);

  // Ice & water shield: Good/Better = eaves only (~10% of squares), Best = full coverage
  const iceWaterSq =
    tier === "best"
      ? breakdown.shingleSquaresWithWaste
      : Math.max(1, Math.round(breakdown.shingleSquaresWithWaste * 0.1 * 10) / 10);

  const lines: CostLine[] = [
    {
      material: "Shingles",
      qty: breakdown.shingleSquaresWithWaste,
      unit: "sq",
      unitPrice: price("shingles"),
      total: Math.round(breakdown.shingleSquaresWithWaste * price("shingles") * 100) / 100,
    },
    {
      material: "Underlayment",
      qty: breakdown.shingleSquares,
      unit: "sq",
      unitPrice: price("underlayment"),
      total: Math.round(breakdown.shingleSquares * price("underlayment") * 100) / 100,
    },
    {
      material: "Ice & Water Shield",
      qty: iceWaterSq,
      unit: "sq",
      unitPrice: price("ice_water_shield"),
      total: Math.round(iceWaterSq * price("ice_water_shield") * 100) / 100,
    },
    {
      material: "Ridge / Hip Cap",
      qty: breakdown.ridgeHipLinFt,
      unit: "lin ft",
      unitPrice: price("ridge_cap"),
      total: Math.round(breakdown.ridgeHipLinFt * price("ridge_cap") * 100) / 100,
    },
    {
      material: "Drip Edge",
      qty: breakdown.dripEdgeLinFt,
      unit: "lin ft",
      unitPrice: price("drip_edge"),
      total: Math.round(breakdown.dripEdgeLinFt * price("drip_edge") * 100) / 100,
    },
    {
      material: "Starter Strips",
      qty: breakdown.starterLinFt,
      unit: "lin ft",
      unitPrice: price("starter_strips"),
      total: Math.round(breakdown.starterLinFt * price("starter_strips") * 100) / 100,
    },
    {
      material: "Step Flashing",
      qty: breakdown.stepFlashingLinFt,
      unit: "lin ft",
      unitPrice: price("step_flashing"),
      total: Math.round(breakdown.stepFlashingLinFt * price("step_flashing") * 100) / 100,
    },
    {
      material: "Pipe Boots",
      qty: totalPipeBoots,
      unit: "units",
      unitPrice: price("pipe_boot"),
      total: Math.round(totalPipeBoots * price("pipe_boot") * 100) / 100,
    },
  ].filter((l) => l.qty > 0);

  const subtotal = Math.round(lines.reduce((s, l) => s + l.total, 0) * 100) / 100;

  return { tier, subtotal, lines };
}

export function calculateAllTierCosts(
  breakdown: RoofingBreakdown,
  priceRows: MaterialPrice[]
): CostEstimate[] {
  return (["good", "better", "best"] as PricingTier[]).map((tier) =>
    calculateCostEstimate(breakdown, priceRows, tier)
  );
}
