import type { RoofGeometry, RoofingBreakdown, PipeBoot, MaterialPreset, MaterialPresetName } from "@shared/schema";
import { materialPresetsData } from "@shared/schema";

const STARTER_SHINGLES_PER_BUNDLE_LIN_FT = 105;

export function computePerFaceWaste(geometry: RoofGeometry): { orientation: string; areaSqFt: number; wastePercent: number }[] {
  const segments = geometry.segments ?? [];
  if (segments.length === 0) return [];

  const hipFt = geometry.hipLinFt ?? 0;
  const ridgeFt = geometry.ridgeLinFt ?? 1;
  const valleyCount = geometry.valleyCount ?? 0;
  const hipRidgeRatio = hipFt / Math.max(ridgeFt, 1);

  const pitches = segments.map(s => s.pitchDegrees);
  const uniquePitches = new Set(pitches.map(p => Math.round(p)));

  return segments.map((seg) => {
    let waste = 0.05;

    const hipContribution = Math.min(hipRidgeRatio * 0.08, 0.10);
    waste += hipContribution;

    if (valleyCount > 0) {
      waste += Math.min(valleyCount * 0.015, 0.06);
    }

    if (uniquePitches.size >= 3) {
      waste += 0.02;
    }

    if (seg.areaSqFt < 100) {
      waste += 0.04;
    } else if (seg.areaSqFt < 250) {
      waste += 0.02;
    }

    if (seg.pitchDegrees > 35) {
      waste += 0.02;
    }

    waste = Math.round(Math.min(waste, 0.25) * 1000) / 1000;

    return {
      orientation: seg.orientation,
      areaSqFt: seg.areaSqFt,
      wastePercent: waste,
    };
  });
}

export function computeOverallWaste(geometry: RoofGeometry): number {
  const perFace = computePerFaceWaste(geometry);
  if (perFace.length === 0) {
    return detectRoofComplexity(geometry).suggestedWaste;
  }
  const totalArea = perFace.reduce((s, f) => s + f.areaSqFt, 0);
  if (totalArea === 0) return 0.10;
  const weightedWaste = perFace.reduce((s, f) => s + f.wastePercent * f.areaSqFt, 0) / totalArea;
  return Math.round(weightedWaste * 1000) / 1000;
}

export function calculateRoofingBreakdown(
  geometry: RoofGeometry,
  wasteFactor?: number,
  presetName?: MaterialPresetName
): RoofingBreakdown {
  const effectiveWaste = wasteFactor ?? 0.10;
  const preset = presetName ? materialPresetsData[presetName] : materialPresetsData.asphalt_shingle;

  const shingleSquares = Math.round((geometry.totalAreaSqFt / 100) * 100) / 100;
  const shingleSquaresWithWaste = Math.round(shingleSquares * (1 + effectiveWaste) * 100) / 100;

  const ridgeHipLinFt = geometry.ridgeLinFt + geometry.hipLinFt;
  const dripEdgeLinFt = geometry.eavePerimeterLinFt;
  const starterLinFt = geometry.eavePerimeterLinFt;
  const starterBundles = Math.ceil(starterLinFt / STARTER_SHINGLES_PER_BUNDLE_LIN_FT);

  const pipeBoots = estimatePipeBoots(geometry.totalAreaSqFt);
  const stepFlashingLinFt = geometry.wallIntersectionLinFt;

  const totalAreaWithWaste = geometry.totalAreaSqFt * (1 + effectiveWaste) * preset.overlapFactor;
  const coverageUnitsRaw = totalAreaWithWaste / preset.coveragePerUnitSqFt;
  const coverageUnits = Math.round((geometry.totalAreaSqFt / preset.coveragePerUnitSqFt) * preset.overlapFactor * 100) / 100;
  const coverageUnitsWithWaste = Math.ceil(coverageUnitsRaw);

  const perFaceWaste = computePerFaceWaste(geometry);

  return {
    shingleSquares,
    wasteFactor: effectiveWaste,
    shingleSquaresWithWaste,
    ridgeHipLinFt,
    dripEdgeLinFt,
    starterLinFt,
    starterBundles,
    pipeBoots,
    stepFlashingLinFt,
    materialPreset: preset.id,
    coverageUnits,
    coverageUnitsWithWaste,
    coverageUnitName: preset.unitNamePlural,
    ridgeCapType: preset.ridgeCapType,
    hipCapType: preset.hipCapType,
    perFaceWaste,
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
  const shingleSquaresWithWaste = Math.round(breakdown.shingleSquares * (1 + newWasteFactor) * 100) / 100;
  const presetName = (breakdown.materialPreset as MaterialPresetName) || "asphalt_shingle";
  const preset = materialPresetsData[presetName] ?? materialPresetsData.asphalt_shingle;
  const totalArea = breakdown.shingleSquares * 100;
  const totalAreaWithWaste = totalArea * (1 + newWasteFactor) * preset.overlapFactor;
  const coverageUnits = Math.round((totalArea / preset.coveragePerUnitSqFt) * preset.overlapFactor * 100) / 100;
  const coverageUnitsWithWaste = Math.ceil(totalAreaWithWaste / preset.coveragePerUnitSqFt);

  return {
    ...breakdown,
    wasteFactor: newWasteFactor,
    shingleSquaresWithWaste,
    coverageUnits,
    coverageUnitsWithWaste,
  };
}

export function recalculateWithPreset(
  geometry: RoofGeometry,
  presetName: MaterialPresetName
): RoofingBreakdown {
  return calculateRoofingBreakdown(geometry, undefined, presetName);
}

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
