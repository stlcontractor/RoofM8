import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronUp, Package, Download, Plus, Trash2, Save } from "lucide-react";
import { useUpdatePipeBoots } from "@/hooks/use-measurements";
import type { RoofingBreakdown, PipeBoot, Measurement, RoofGeometry, MaterialPresetName } from "@shared/schema";
import { materialPresetsData, materialPresetNames } from "@shared/schema";
import { generatePDF, generatePDFBase64 } from "@/lib/pdf-generator";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import type { CompanySettings } from "@shared/schema";

const PIPE_BOOT_SIZES: readonly PipeBoot["size"][] = ['1½"', '2"', '3"', '4"'];

function computePresetBreakdown(
  baseBreakdown: RoofingBreakdown,
  geometry: RoofGeometry | null,
  presetName: MaterialPresetName
): RoofingBreakdown {
  const preset = materialPresetsData[presetName];
  const totalArea = geometry?.totalAreaSqFt ?? baseBreakdown.shingleSquares * 100;
  const wasteFactor = baseBreakdown.wasteFactor;

  const totalAreaWithWaste = totalArea * (1 + wasteFactor) * preset.overlapFactor;
  const coverageUnits = Math.round((totalArea / preset.coveragePerUnitSqFt) * preset.overlapFactor * 100) / 100;
  const coverageUnitsWithWaste = Math.ceil(totalAreaWithWaste / preset.coveragePerUnitSqFt);

  return {
    ...baseBreakdown,
    materialPreset: preset.id,
    coverageUnits,
    coverageUnitsWithWaste,
    coverageUnitName: preset.unitNamePlural,
    ridgeCapType: preset.ridgeCapType,
    hipCapType: preset.hipCapType,
  };
}

export function MaterialsBreakdown({ measurement }: { measurement: Measurement }) {
  const breakdown = measurement.roofingBreakdown as RoofingBreakdown | null;
  const geometry = measurement.roofGeometry as RoofGeometry | null;
  const [isOpen, setIsOpen] = useState(true);
  const [selectedPreset, setSelectedPreset] = useState<MaterialPresetName>(
    (breakdown?.materialPreset as MaterialPresetName) || "asphalt_shingle"
  );
  const [pipeBoots, setPipeBoots] = useState<PipeBoot[]>(
    breakdown?.pipeBoots || []
  );
  const [pipeBootsDirty, setPipeBootsDirty] = useState(false);

  useEffect(() => {
    if (breakdown?.pipeBoots) {
      setPipeBoots(breakdown.pipeBoots);
      setPipeBootsDirty(false);
    }
  }, [measurement.id]);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const updatePipeBoots = useUpdatePipeBoots();
  const { toast } = useToast();
  const { data: companySettings } = useQuery<Partial<CompanySettings>>({
    queryKey: ["/api/settings/company"],
  });

  const presetBreakdown = useMemo(() => {
    if (!breakdown) return null;
    return computePresetBreakdown(breakdown, geometry, selectedPreset);
  }, [breakdown, geometry, selectedPreset]);

  if (!breakdown || !presetBreakdown) return null;

  const wasteFactor = presetBreakdown.wasteFactor;
  const wastePercent = Math.round(wasteFactor * 100);
  const adjustedSquares = presetBreakdown.shingleSquaresWithWaste;
  const preset = materialPresetsData[selectedPreset] ?? materialPresetsData.asphalt_shingle;
  const isAsphalt = selectedPreset === "asphalt_shingle";

  const handleAddPipeBoot = () => {
    const usedSizes = pipeBoots.map(b => b.size);
    const availableSize = PIPE_BOOT_SIZES.find(s => !usedSizes.includes(s)) || PIPE_BOOT_SIZES[0];
    setPipeBoots([...pipeBoots, { size: availableSize, quantity: 1 }]);
    setPipeBootsDirty(true);
  };

  const handleRemovePipeBoot = (idx: number) => {
    setPipeBoots(pipeBoots.filter((_, i) => i !== idx));
    setPipeBootsDirty(true);
  };

  const handlePipeBootChange = (idx: number, field: "size" | "quantity", value: string | number) => {
    const updated = [...pipeBoots];
    if (field === "quantity") {
      updated[idx] = { ...updated[idx], quantity: Number(value) || 0 };
    } else {
      const validSize = PIPE_BOOT_SIZES.find(size => size === value);
      if (!validSize) return;
      updated[idx] = { ...updated[idx], size: validSize };
    }
    setPipeBoots(updated);
    setPipeBootsDirty(true);
  };

  const handleSavePipeBoots = () => {
    updatePipeBoots.mutate(
      { id: measurement.id, pipeBoots },
      { onSuccess: () => setPipeBootsDirty(false) }
    );
  };

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const pdfBreakdown = { ...presetBreakdown, pipeBoots };
      await generatePDF(measurement, pdfBreakdown, companySettings);
      toast({ title: "PDF Downloaded", description: "Your materials breakdown report has been saved." });

      if (measurement.jobId) {
        try {
          const pdfBase64 = await generatePDFBase64(measurement, pdfBreakdown, companySettings);
          const res = await fetch(`/api/measurements/${measurement.id}/post-diary`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pdfBase64 }),
            credentials: "include",
          });
          if (res.ok) {
            toast({ title: "Posted to ServiceM8", description: "Report added to job diary." });
          } else {
            const data = await res.json().catch(() => null);
            if (data?.message) {
              if (res.status === 503) {
                console.info("ServiceM8 not configured:", data.message);
              } else {
                toast({ title: "Diary Post Failed", description: data.message, variant: "destructive" });
              }
            }
          }
        } catch (diaryErr) {
          console.error("ServiceM8 diary posting error:", diaryErr);
        }
      }
    } catch (err) {
      toast({ title: "PDF Error", description: "Failed to generate PDF report.", variant: "destructive" });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const totalPipeBootCount = pipeBoots.reduce((sum, b) => sum + b.quantity, 0);
  const perFaceWaste = presetBreakdown.perFaceWaste ?? [];

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="shadow-soft border-border/60" data-testid="card-materials-breakdown">
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-secondary/30 transition-colors rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Package className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle data-testid="text-materials-title">Materials Breakdown</CardTitle>
                  <CardDescription>Calculated roofing materials for this measurement</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="default"
                  size="sm"
                  className="gap-2"
                  disabled={isGeneratingPdf}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownloadPdf();
                  }}
                  data-testid="button-download-pdf"
                >
                  <Download className="w-4 h-4" />
                  {isGeneratingPdf ? "Generating..." : "Download PDF Report"}
                </Button>
                {isOpen ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center gap-4 p-4 bg-secondary/30 rounded-xl border border-border/50">
              <div className="flex items-center gap-3">
                <Label htmlFor="material-preset" className="text-sm font-medium" data-testid="label-material-preset">
                  Material Type
                </Label>
                <Select
                  value={selectedPreset}
                  onValueChange={(val) => setSelectedPreset(val as MaterialPresetName)}
                >
                  <SelectTrigger className="w-[200px]" id="material-preset" data-testid="select-material-preset">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {materialPresetNames.map((name) => (
                      <SelectItem key={name} value={name} data-testid={`option-preset-${name}`}>
                        {materialPresetsData[name].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <Label className="text-sm font-medium" data-testid="label-waste-factor">
                  Waste Factor
                </Label>
                <Badge variant="secondary" className="text-xs" data-testid="badge-waste-factor">
                  {wastePercent}%
                </Badge>
              </div>
            </div>

            <div className="rounded-xl border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-secondary/50">
                  <TableRow>
                    <TableHead className="font-semibold">Material</TableHead>
                    <TableHead className="text-right font-semibold">Value</TableHead>
                    <TableHead className="text-right font-semibold">Unit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="hover:bg-primary/5 transition-colors" data-testid="row-coverage-units">
                    <TableCell className="font-medium">
                      <div>
                        {preset.label}
                        <Badge variant="secondary" className="ml-2 text-xs" data-testid="badge-waste-percent">
                          {wastePercent}% waste
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Base: {presetBreakdown.coverageUnits} {preset.unitNamePlural}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-lg font-semibold" data-testid="text-coverage-units">
                      {presetBreakdown.coverageUnitsWithWaste}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">{preset.unitNamePlural}</TableCell>
                  </TableRow>

                  {isAsphalt && (
                    <TableRow className="hover:bg-primary/5 transition-colors" data-testid="row-shingles">
                      <TableCell className="font-medium">
                        <div>Shingles (squares)</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          Base: {breakdown.shingleSquares} squares
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-lg font-semibold" data-testid="text-shingle-squares">
                        {adjustedSquares}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">squares</TableCell>
                    </TableRow>
                  )}

                  <TableRow className="hover:bg-primary/5 transition-colors" data-testid="row-ridge-hip">
                    <TableCell className="font-medium">
                      <div>{presetBreakdown.ridgeCapType ?? "Ridge & Hip Cap"}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-lg font-semibold" data-testid="text-ridge-hip">
                      {breakdown.ridgeHipLinFt}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">linear ft</TableCell>
                  </TableRow>

                  <TableRow className="hover:bg-primary/5 transition-colors" data-testid="row-drip-edge">
                    <TableCell className="font-medium">Drip Edge</TableCell>
                    <TableCell className="text-right font-mono text-lg font-semibold" data-testid="text-drip-edge">
                      {breakdown.dripEdgeLinFt}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">linear ft</TableCell>
                  </TableRow>

                  {isAsphalt && (
                    <TableRow className="hover:bg-primary/5 transition-colors" data-testid="row-starter">
                      <TableCell className="font-medium">
                        <div>Starter Shingles</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {breakdown.starterLinFt} lin ft = {breakdown.starterBundles} bundle{breakdown.starterBundles !== 1 ? 's' : ''}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-lg font-semibold" data-testid="text-starter-bundles">
                        {breakdown.starterBundles}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">bundles</TableCell>
                    </TableRow>
                  )}

                  <TableRow className="hover:bg-primary/5 transition-colors" data-testid="row-step-flashing">
                    <TableCell className="font-medium">Step Flashing</TableCell>
                    <TableCell className="text-right font-mono text-lg font-semibold" data-testid="text-step-flashing">
                      {breakdown.stepFlashingLinFt}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">linear ft</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            {perFaceWaste.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-semibold text-sm">Per-Face Waste Breakdown</h4>
                <div className="rounded-xl border border-border overflow-hidden">
                  <Table>
                    <TableHeader className="bg-secondary/50">
                      <TableRow>
                        <TableHead className="font-semibold">Face</TableHead>
                        <TableHead className="text-right font-semibold">Area</TableHead>
                        <TableHead className="text-right font-semibold">Waste %</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {perFaceWaste.map((face, idx) => (
                        <TableRow key={idx} data-testid={`row-face-waste-${idx}`}>
                          <TableCell className="font-medium">{face.orientation}</TableCell>
                          <TableCell className="text-right font-mono">{face.areaSqFt.toLocaleString()} ft²</TableCell>
                          <TableCell className="text-right">
                            <Badge variant={face.wastePercent >= 0.15 ? "destructive" : "secondary"} className="text-xs">
                              {Math.round(face.wastePercent * 100)}%
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-sm flex items-center gap-2">
                  Pipe Boots
                  <Badge variant="outline" data-testid="badge-pipe-boot-count">{totalPipeBootCount} total</Badge>
                </h4>
                <div className="flex items-center gap-2">
                  {pipeBootsDirty && (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleSavePipeBoots}
                      disabled={updatePipeBoots.isPending}
                      className="gap-1"
                      data-testid="button-save-pipe-boots"
                    >
                      <Save className="w-3 h-3" />
                      {updatePipeBoots.isPending ? "Saving..." : "Save"}
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={handleAddPipeBoot} className="gap-1" data-testid="button-add-pipe-boot">
                    <Plus className="w-3 h-3" />
                    Add Size
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader className="bg-secondary/50">
                    <TableRow>
                      <TableHead className="font-semibold">Size</TableHead>
                      <TableHead className="font-semibold">Quantity</TableHead>
                      <TableHead className="w-[60px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pipeBoots.map((boot, idx) => (
                      <TableRow key={idx} data-testid={`row-pipe-boot-${idx}`}>
                        <TableCell>
                          <Select
                            value={boot.size}
                            onValueChange={(val) => handlePipeBootChange(idx, "size", val)}
                          >
                            <SelectTrigger className="w-[100px]" data-testid={`select-pipe-boot-size-${idx}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PIPE_BOOT_SIZES.map((s) => (
                                <SelectItem key={s} value={s}>{s}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min={0}
                            value={boot.quantity}
                            onChange={(e) => handlePipeBootChange(idx, "quantity", e.target.value)}
                            className="w-[80px]"
                            data-testid={`input-pipe-boot-qty-${idx}`}
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemovePipeBoot(idx)}
                            data-testid={`button-remove-pipe-boot-${idx}`}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {pipeBoots.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground py-4">
                          No pipe boots configured. Click "Add Size" to add one.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
