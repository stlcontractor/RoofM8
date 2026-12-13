import { useState } from "react";
import { Ruler, Maximize, FileImage, Briefcase, MapPin, Calendar, Satellite, Share2, Check, Minus, Download, Loader2 } from "lucide-react";
import { format, isValid } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMeasurement } from "@/hooks/use-measurements";
import { MaterialsBreakdown } from "./materials-breakdown";
import { SatelliteMap } from "./satellite-map";
import { CertainTeedPicker } from "./certainteed-picker";
import { RoofVisualizer } from "./roof-visualizer";
import { generatePDF } from "@/lib/pdf-generator";
import { useToast } from "@/hooks/use-toast";
import type { RoofGeometry, RoofingBreakdown, CertainTeedColor, CertainTeedProductLine } from "@shared/schema";

export function MeasurementDetail({ id }: { id: number | null }) {
  const { data: measurement, isLoading } = useMeasurement(id);
  const [copied, setCopied] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [selectedLine, setSelectedLine] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<CertainTeedColor | null>(null);
  const [selectedProductName, setSelectedProductName] = useState<string>("");
  const { toast } = useToast();

  function handleCertainTeedSelect(line: CertainTeedProductLine, color: CertainTeedColor) {
    setSelectedLine(line.id);
    setSelectedColor(color);
    setSelectedProductName(line.name);
  }

  async function handleDownloadPDF() {
    if (!measurement) return;
    const breakdown = measurement.roofingBreakdown as RoofingBreakdown | undefined;
    if (!breakdown) {
      toast({ title: "No materials data", description: "Cannot generate PDF without materials breakdown.", variant: "destructive" });
      return;
    }
    setPdfLoading(true);
    try {
      await generatePDF(measurement, breakdown);
      toast({ title: "PDF Downloaded", description: "Your roof measurement report has been saved." });
    } catch (err) {
      toast({ title: "PDF Failed", description: "Could not generate PDF. Please try again.", variant: "destructive" });
    } finally {
      setPdfLoading(false);
    }
  }

  function handleShareReport() {
    if (!measurement?.shareToken) return;
    const shareUrl = `${window.location.origin}/report/${measurement.shareToken}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      toast({ title: "Link Copied", description: "Shareable report link copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      toast({ title: "Copy Failed", description: "Could not copy link. Please try again.", variant: "destructive" });
    });
  }

  if (!id) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground border border-dashed border-border/60 rounded-2xl bg-card/50 animate-fade-in">
        <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mb-4 text-muted-foreground">
          <Maximize className="w-7 h-7 opacity-40" />
        </div>
        <h3 className="text-base font-semibold text-foreground">No Measurement Selected</h3>
        <p className="mt-2 max-w-xs text-sm">
          Select a job from the list or create a new measurement to view details.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <Card className="h-full shadow-soft border-border/50">
        <CardContent className="p-6 space-y-6">
          <Skeleton className="h-8 w-1/3" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!measurement) return null;

  const pitchData = Array.isArray(measurement.pitchData) 
    ? measurement.pitchData 
    : [];

  return (
    <div className="flex flex-col gap-5 h-full animate-fade-in">
        <p className="rounded-md border p-3 text-sm text-foreground">Planning only. Verify roof area on site. Edge lengths, penetrations and edge-based materials are allowances, not aerial measurements.</p>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 bg-card p-5 rounded-xl shadow-soft border border-border/50">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="secondary" className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              <Briefcase className="w-3 h-3 mr-1 inline" />
              {measurement.jobId || `JOB-${measurement.id.toString().padStart(4, '0')}`}
            </Badge>
            {measurement.createdAt && (
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {format(new Date(measurement.createdAt), "MMM d, yyyy")}
              </span>
            )}
            {measurement.imageryDate && isValid(new Date(measurement.imageryDate + "T00:00:00")) && (
              <span className="text-[11px] text-muted-foreground flex items-center gap-1" data-testid="text-imagery-date">
                <Satellite className="w-3 h-3" />
                Imagery: {format(new Date(measurement.imageryDate + "T00:00:00"), "MMM d, yyyy")}
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold flex items-start gap-2 mt-1" data-testid="text-measurement-address">
            <MapPin className="w-5 h-5 text-primary shrink-0 mt-1" />
            {measurement.address}
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadPDF}
            disabled={pdfLoading}
            className="gap-1.5"
            data-testid="button-download-pdf"
          >
            {pdfLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            {pdfLoading ? "Generating..." : "PDF"}
          </Button>
          {measurement.shareToken && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleShareReport}
              className="gap-1.5"
              data-testid="button-share-report"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Share"}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="md:col-span-1 shadow-soft border-border/50 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-primary/5 rounded-full blur-2xl -mr-8 -mt-8" />
          <CardHeader className="pb-2 relative z-10">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-2 uppercase tracking-wider">
              <Ruler className="w-3.5 h-3.5" />
              Total Roof Area
            </CardTitle>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-extrabold tracking-tighter text-foreground" data-testid="text-total-sqft">
                {measurement.totalSqFt.toLocaleString()}
              </span>
              <span className="text-sm text-muted-foreground font-medium">sq ft</span>
            </div>
            <div className="mt-3 pt-3 border-t border-border/40">
              <p className="text-[11px] text-muted-foreground">
                Measured via Google Solar API satellite imagery.
                {measurement.imageryDate && isValid(new Date(measurement.imageryDate + "T00:00:00")) && (
                  <> Imagery captured {format(new Date(measurement.imageryDate + "T00:00:00"), "MMM d, yyyy")}.</>
                )}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 shadow-soft border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium flex items-center gap-2 text-muted-foreground uppercase tracking-wider">
              <FileImage className="w-3.5 h-3.5" />
              Roof Geometry
            </CardTitle>
          </CardHeader>
          <CardContent>
            {measurement.diagramUrl ? (
              <div className="rounded-lg overflow-hidden border border-border bg-secondary/20 aspect-video relative group">
                <img 
                  src={measurement.diagramUrl} 
                  alt="Roof Diagram" 
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500" 
                  data-testid="img-roof-diagram"
                />
                <div className="absolute inset-0 ring-1 ring-inset ring-black/5 rounded-lg pointer-events-none" />
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border/60 bg-secondary/10 aspect-video flex flex-col items-center justify-center text-muted-foreground">
                <Maximize className="w-8 h-8 text-muted-foreground/30 mb-2" />
                <p className="text-sm font-medium text-foreground">Geometry Processed</p>
                <p className="text-xs text-muted-foreground">Diagram data available via API</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <SatelliteMap address={measurement.address} />

      <Card className="shadow-soft border-border/50">
        <CardHeader>
          <CardTitle className="text-base">Pitch Analysis</CardTitle>
          <CardDescription className="text-xs">Roof facet inclines and multiplier factors</CardDescription>
        </CardHeader>
        <CardContent>
          {pitchData.length > 0 ? (
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-secondary/40">
                  <TableRow>
                    <TableHead className="text-xs font-semibold">Roof Face</TableHead>
                    <TableHead className="text-right text-xs font-semibold">Area</TableHead>
                    <TableHead className="text-right text-xs font-semibold">Pitch</TableHead>
                    <TableHead className="text-right text-xs font-semibold">Factor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pitchData.map((data: any, idx: number) => (
                    <TableRow key={idx} className="hover:bg-primary/3 transition-colors" data-testid={`row-pitch-${idx}`}>
                      <TableCell className="font-medium text-sm">{data.side}</TableCell>
                      <TableCell className="text-right text-sm tabular-nums">
                        {data.areaSqFt != null ? `${data.areaSqFt.toLocaleString()} sq ft` : "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">{data.pitch}°</TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm">
                        {(1 / Math.cos(data.pitch * (Math.PI / 180))).toFixed(2)}x
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-6 text-muted-foreground bg-secondary/10 rounded-lg border border-dashed border-border/50 text-sm">
              No specific pitch data available for this geometry.
            </div>
          )}
        </CardContent>
      </Card>

      <LinearMeasurementsCard geometry={measurement.roofGeometry as RoofGeometry | null} />

      <MaterialsBreakdown measurement={measurement} />

      <CertainTeedPicker
        selectedLine={selectedLine}
        selectedColor={selectedColor}
        onSelect={handleCertainTeedSelect}
      />

      <RoofVisualizer
        address={measurement.address}
        selectedColor={selectedColor}
        productName={selectedProductName}
      />
    </div>
  );
}

function LinearMeasurementsCard({ geometry }: { geometry: RoofGeometry | null }) {
  if (!geometry) return null;
  const edges = [
    { label: "Ridge", value: geometry.ridgeLinFt ?? 0 },
    { label: "Hip", value: geometry.hipLinFt ?? 0 },
    { label: "Valley", value: geometry.valleyLinFt ?? 0 },
    { label: "Eave", value: geometry.eavePerimeterLinFt ?? 0 },
    { label: "Rake", value: geometry.rakeLinFt ?? 0 },
  ];
  return (
    <Card className="shadow-soft border-border/50" data-testid="card-linear-measurements">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Minus className="w-4 h-4 text-primary" />
          Linear Measurements
        </CardTitle>
        <CardDescription className="text-xs">Edge lengths for guttering, flashing, and trim</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {edges.map((edge) => (
            <div
              key={edge.label}
              className="bg-secondary/30 rounded-lg p-3 text-center border border-border/30"
              data-testid={`text-linear-${edge.label.toLowerCase()}`}
            >
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-1">{edge.label}</p>
              <p className="text-lg font-bold tabular-nums text-foreground">{edge.value}</p>
              <p className="text-[10px] text-muted-foreground">lin ft</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
