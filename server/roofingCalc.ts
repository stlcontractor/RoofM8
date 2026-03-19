import type { RoofGeometry, RoofingBreakdown, PipeBoot } from "@shared/schema";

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

  const isComplex = uniquePitches.size >= 3 || hipRidgeRatio > 0.5;
  const suggestedWaste = isComplex ? 0.15 : 0.10;
  const reason = isComplex
    ? `${uniquePitches.size} distinct pitch angles detected — hip/complex layout`
    : "Uniform pitch detected — standard gable/simple layout";

  return { isComplex, suggestedWaste, reason };
}
