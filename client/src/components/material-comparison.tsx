import { useState, useMemo } from "react";
import { Layers, DollarSign } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import type { RoofingBreakdown, RoofGeometry, MaterialPresetName } from "@shared/schema";
import { materialPresetsData, materialPresetNames } from "@shared/schema";

function computePresetBreakdown(
  baseBreakdown: RoofingBreakdown,
  geometry: RoofGeometry | null,
  presetName: MaterialPresetName
) {
  const preset = materialPresetsData[presetName];
  const totalArea = geometry?.totalAreaSqFt ?? baseBreakdown.shingleSquares * 100;
  const wasteFactor = baseBreakdown.wasteFactor;
  const totalAreaWithWaste = totalArea * (1 + wasteFactor) * preset.overlapFactor;
  const coverageUnits = Math.round((totalArea / preset.coveragePerUnitSqFt) * preset.overlapFactor * 100) / 100;
  const coverageUnitsWithWaste = Math.ceil(totalAreaWithWaste / preset.coveragePerUnitSqFt);

  return {
    presetName,
    preset,
    coverageUnits,
    coverageUnitsWithWaste,
    ridgeCapType: preset.ridgeCapType,
    hipCapType: preset.hipCapType,
  };
}

interface MaterialComparisonTableProps {
  breakdown: RoofingBreakdown;
  geometry: RoofGeometry | null;
  selectedPreset: MaterialPresetName;
}

export function MaterialComparisonTable({ breakdown, geometry, selectedPreset }: MaterialComparisonTableProps) {
  const allPresets = useMemo(() => {
    return materialPresetNames.map((name) =>
      computePresetBreakdown(breakdown, geometry, name)
    );
  }, [breakdown, geometry]);

  return (
    <Card className="mb-6 border-border/50" data-testid="card-material-comparison">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-600" />
          Compare Materials
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border border-border overflow-x-auto">
          <Table>
            <TableHeader className="bg-secondary/40">
              <TableRow>
                <TableHead className="text-xs font-semibold">Material</TableHead>
                <TableHead className="text-right text-xs font-semibold">Coverage Units</TableHead>
                <TableHead className="text-right text-xs font-semibold">With Waste</TableHead>
                <TableHead className="text-right text-xs font-semibold whitespace-nowrap">Ridge Cap</TableHead>
                <TableHead className="text-right text-xs font-semibold whitespace-nowrap">Hip Cap</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allPresets.map((p) => {
                const isSelected = p.presetName === selectedPreset;
                return (
                  <TableRow
                    key={p.presetName}
                    className={isSelected ? "bg-blue-50/60 dark:bg-blue-950/30" : ""}
                    data-testid={`row-compare-${p.presetName}`}
                  >
                    <TableCell className="font-medium text-sm">
                      <span className="flex items-center gap-2">
                        {p.preset.label}
                        {isSelected && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Selected</Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums" data-testid={`text-compare-units-${p.presetName}`}>
                      {p.coverageUnits} {p.preset.unitNamePlural}
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums font-medium" data-testid={`text-compare-waste-${p.presetName}`}>
                      {p.coverageUnitsWithWaste} {p.preset.unitNamePlural}
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground" data-testid={`text-compare-ridge-${p.presetName}`}>
                      {p.ridgeCapType}
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground" data-testid={`text-compare-hip-${p.presetName}`}>
                      {p.hipCapType}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

interface CostEstimatorProps {
  breakdown: RoofingBreakdown;
  geometry: RoofGeometry | null;
  selectedPreset: MaterialPresetName;
}

export function CostEstimator({ breakdown, geometry, selectedPreset }: CostEstimatorProps) {
  const [pricePerUnit, setPricePerUnit] = useState("");

  const presetData = useMemo(() => {
    return computePresetBreakdown(breakdown, geometry, selectedPreset);
  }, [breakdown, geometry, selectedPreset]);

  const price = parseFloat(pricePerUnit);
  const hasValidPrice = !isNaN(price) && price > 0;
  const totalCost = hasValidPrice ? price * presetData.coverageUnitsWithWaste : null;

  return (
    <Card className="mb-6 border-border/50" data-testid="card-cost-estimator">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-green-600" />
          Cost Estimator
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[180px]">
              <Label htmlFor="price-per-unit" className="text-sm text-muted-foreground mb-1.5 block">
                Price per {presetData.preset.unitName} ({presetData.preset.label})
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                <Input
                  id="price-per-unit"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={pricePerUnit}
                  onChange={(e) => setPricePerUnit(e.target.value)}
                  className="pl-7 tabular-nums"
                  data-testid="input-price-per-unit"
                />
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground mb-1" data-testid="text-units-needed">
                {presetData.coverageUnitsWithWaste} {presetData.preset.unitNamePlural} needed
              </p>
            </div>
          </div>

          {totalCost !== null && (
            <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg p-4 flex items-center justify-between" data-testid="text-total-cost">
              <span className="text-sm font-medium text-green-800 dark:text-green-200">Estimated Material Cost</span>
              <span className="text-lg font-bold text-green-700 dark:text-green-300 tabular-nums">
                ${totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {!hasValidPrice && (
            <p className="text-xs text-muted-foreground">
              Enter a price per {presetData.preset.unitName} above to see the estimated total material cost.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
