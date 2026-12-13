import { useState, useEffect, useMemo } from "react";
import { Satellite, Download, Loader2, MapPin, Ruler, Layers, Calendar, Minus, ArrowRight, Mail, Check, Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { generatePDF } from "@/lib/pdf-generator";
import { MaterialComparisonTable, CostEstimator } from "@/components/material-comparison";
import { AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Measurement, RoofingBreakdown, RoofGeometry, MaterialPresetName } from "@shared/schema";
import { materialPresetsData, materialPresetNames } from "@shared/schema";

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
    <Card className="mb-6 border-border/50" data-testid="card-linear-measurements">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Minus className="w-4 h-4 text-blue-600" />
          Linear Measurements
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {edges.map((edge) => (
            <div
              key={edge.label}
              className="bg-secondary/30 rounded-lg p-2 text-center border border-border/30"
              data-testid={`text-linear-${edge.label.toLowerCase()}`}
            >
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{edge.label}</p>
              <p className="text-base font-bold tabular-nums text-foreground">{edge.value}</p>
              <p className="text-[10px] text-muted-foreground">lin ft</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SharedSatelliteMap({ address }: { address: string }) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/public/google-places-key")
      .then((r) => r.json())
      .then((data: { key: string }) => {
        if (data.key) setApiKey(data.key);
      })
      .catch(() => {});
  }, []);

  if (!apiKey || error) return null;

  const encodedAddress = encodeURIComponent(address);
  const embedUrl = `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${encodedAddress}&maptype=satellite&zoom=19`;

  return (
    <div className="mb-6" data-testid="satellite-map-shared">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span className="text-sm font-medium text-foreground">Interactive Satellite View</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => setExpanded(!expanded)}
          data-testid="button-toggle-shared-map"
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </Button>
      </div>
      <div className={`rounded-xl overflow-hidden border border-border/50 ${expanded ? "h-[400px]" : "h-56"} transition-all duration-300`}>
        <iframe
          src={embedUrl}
          className="w-full h-full border-0"
          allowFullScreen
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          title={`Satellite view of ${address}`}
          onError={() => setError(true)}
          data-testid="iframe-satellite-map-shared"
        />
      </div>
    </div>
  );
}

export default function SharedReport() {
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<MaterialPresetName>("asphalt_shingle");
  const [emailInput, setEmailInput] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const { toast } = useToast();

  const pathParts = window.location.pathname.split("/");
  const token = pathParts[pathParts.length - 1];

  useEffect(() => {
    if (!token) {
      setError("Invalid report link");
      setLoading(false);
      return;
    }

    fetch(`/api/public/report/${token}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Report not found");
        const data = await res.json();
        setMeasurement(data);
        document.title = `Roof Report — ${data.address} — Skywalk`;
      })
      .catch((err) => setError(err.message || "Failed to load report"))
      .finally(() => setLoading(false));
  }, [token]);

  const breakdown = measurement?.roofingBreakdown as RoofingBreakdown | undefined;
  const geometry = measurement?.roofGeometry as RoofGeometry | undefined;
  const pitchData = measurement?.pitchData as Array<{ side: string; pitch: number; areaSqFt?: number }> | undefined;

  const presetBreakdown = useMemo(() => {
    if (!breakdown) return null;
    return computePresetBreakdown(breakdown, geometry ?? null, selectedPreset);
  }, [breakdown, geometry, selectedPreset]);

  const preset = materialPresetsData[selectedPreset];

  async function handleDownloadPDF() {
    if (!measurement || !presetBreakdown) return;
    setPdfLoading(true);
    try {
      await generatePDF(measurement, presetBreakdown);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleEmailReport() {
    if (!emailInput || !token || emailSending) return;
    setEmailSending(true);
    try {
      const res = await fetch("/api/public/email-shared-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareToken: token, email: emailInput }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ message: "Failed to send email" }));
        throw new Error(data.message);
      }
      setEmailSent(true);
      toast({ title: "Email Sent", description: `Report sent to ${emailInput}` });
      setTimeout(() => setEmailSent(false), 5000);
    } catch (err: any) {
      toast({ title: "Failed", description: err.message || "Could not send email", variant: "destructive" });
    } finally {
      setEmailSending(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center mx-auto">
            <Satellite className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-pulse" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Loading Report...</h1>
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
        </div>
      </div>
    );
  }

  if (error || !measurement) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-sm">
          <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center mx-auto">
            <Satellite className="w-8 h-8 text-red-600 dark:text-red-400" />
          </div>
          <h1 className="text-xl font-bold text-foreground">{error || "Report not found"}</h1>
          <p className="text-sm text-muted-foreground">This report link may be invalid or the report may no longer exist.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <header className="px-4 py-4 flex items-center justify-between max-w-2xl mx-auto">
        <a href="/" className="flex items-center gap-2" data-testid="link-logo">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
            <Satellite className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold text-foreground">Skywalk</span>
        </a>
        <span className="text-xs text-muted-foreground bg-secondary/60 px-2 py-1 rounded-full">Shared Report</span>
      </header>

      <main className="px-4 pb-12 max-w-2xl mx-auto">
        <p className="rounded-md border p-3 text-sm text-foreground">Planning only. Verify roof area on site. Edge lengths, penetrations and edge-based materials are allowances, not aerial measurements.</p>
        <div className="mb-6">
          <h1 className="text-xl font-bold text-foreground mb-1" data-testid="text-address">{measurement.address}</h1>
          <p className="text-sm text-muted-foreground">
            Measured {measurement.createdAt ? new Date(measurement.createdAt).toLocaleDateString() : "today"}
          </p>
          {measurement.imageryDate && !isNaN(new Date(measurement.imageryDate + "T00:00:00").getTime()) && (() => {
            const imageryDateObj = new Date(measurement.imageryDate + "T00:00:00");
            const monthsAgo = Math.floor((Date.now() - imageryDateObj.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
            return (
              <>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1" data-testid="text-imagery-date">
                  <Calendar className="w-3 h-3" />
                  Satellite imagery date: {imageryDateObj.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                </p>
                {monthsAgo >= 6 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1" data-testid="text-imagery-freshness">
                    <AlertTriangle className="w-3 h-3" />
                    Imagery captured {monthsAgo} months ago — verify current roof condition on-site
                  </p>
                )}
              </>
            );
          })()}
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-border/50 p-3 text-center">
            <Ruler className="w-4 h-4 text-blue-600 mx-auto mb-1" />
            <p className="text-lg font-bold text-foreground" data-testid="text-total-sqft">{measurement.totalSqFt.toLocaleString()}</p>
            <p className="text-[10px] text-muted-foreground">Total sq ft</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-border/50 p-3 text-center">
            <Layers className="w-4 h-4 text-blue-600 mx-auto mb-1" />
            <p className="text-lg font-bold text-foreground" data-testid="text-squares">{presetBreakdown?.coverageUnitsWithWaste ?? breakdown?.shingleSquaresWithWaste ?? "—"}</p>
            <p className="text-[10px] text-muted-foreground">{preset.unitNamePlural} (w/ waste)</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-border/50 p-3 text-center">
            <MapPin className="w-4 h-4 text-blue-600 mx-auto mb-1" />
            <p className="text-lg font-bold text-foreground" data-testid="text-faces">{pitchData?.length ?? "—"}</p>
            <p className="text-[10px] text-muted-foreground">Roof Faces</p>
          </div>
        </div>

        {measurement.diagramUrl && (
          <div className="rounded-xl overflow-hidden border border-border/50 mb-6">
            <img
              src={measurement.diagramUrl}
              alt="Satellite roof view"
              className="w-full h-48 sm:h-64 object-cover"
              data-testid="img-satellite"
            />
          </div>
        )}

        <SharedSatelliteMap address={measurement.address} />

        <Card className="mb-6 border-border/50">
          <CardContent className="pt-4">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <Label htmlFor="shared-material-preset" className="text-sm font-medium" data-testid="label-material-preset">
                Material Type
              </Label>
              <Select
                value={selectedPreset}
                onValueChange={(val) => setSelectedPreset(val as MaterialPresetName)}
              >
                <SelectTrigger className="w-[200px]" id="shared-material-preset" data-testid="select-material-preset">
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
              {presetBreakdown && (
                <Badge variant="secondary" className="text-xs" data-testid="badge-waste-factor">
                  {Math.round(presetBreakdown.wasteFactor * 100)}% waste
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {pitchData && pitchData.length > 0 && (
          <Card className="mb-6 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Roof Faces</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader className="bg-secondary/40">
                    <TableRow>
                      <TableHead className="text-xs font-semibold">Face</TableHead>
                      <TableHead className="text-right text-xs font-semibold">Area</TableHead>
                      <TableHead className="text-right text-xs font-semibold">Pitch</TableHead>
                      <TableHead className="text-right text-xs font-semibold">Factor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pitchData.map((data, idx) => (
                      <TableRow key={idx} data-testid={`row-face-${idx}`}>
                        <TableCell className="font-medium text-sm">{data.side}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums">
                          {data.areaSqFt != null ? `${data.areaSqFt.toLocaleString()} ft²` : "—"}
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
            </CardContent>
          </Card>
        )}

        <LinearMeasurementsCard geometry={geometry ?? null} />

        {presetBreakdown && (
          <Card className="mb-6 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Materials Estimate — {preset.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {[
                  { label: `${preset.label} (incl. waste)`, value: `${presetBreakdown.coverageUnitsWithWaste} ${preset.unitNamePlural}` },
                  ...(selectedPreset === "asphalt_shingle" ? [{ label: "Underlayment", value: `${presetBreakdown.shingleSquares} squares` }] : []),
                  { label: presetBreakdown.ridgeCapType ?? "Ridge & Hip Cap", value: `${presetBreakdown.ridgeHipLinFt} lin ft` },
                  { label: "Drip Edge", value: `${presetBreakdown.dripEdgeLinFt} lin ft` },
                  ...(selectedPreset === "asphalt_shingle" ? [{ label: "Starter Shingles", value: `${presetBreakdown.starterLinFt} lin ft (${presetBreakdown.starterBundles} bundles)` }] : []),
                  ...(presetBreakdown.stepFlashingLinFt > 0 ? [{ label: "Step Flashing", value: `${presetBreakdown.stepFlashingLinFt} lin ft` }] : []),
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                    <span className="text-sm text-muted-foreground">{item.label}</span>
                    <span className="text-sm font-medium text-foreground tabular-nums" data-testid={`text-material-${i}`}>{item.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {breakdown && (
          <MaterialComparisonTable
            breakdown={breakdown}
            geometry={geometry ?? null}
            selectedPreset={selectedPreset}
          />
        )}

        {breakdown && (
          <CostEstimator
            breakdown={breakdown}
            geometry={geometry ?? null}
            selectedPreset={selectedPreset}
          />
        )}

        <div className="space-y-3">
          <Button
            onClick={handleDownloadPDF}
            disabled={pdfLoading}
            className="w-full h-12 text-base font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
            data-testid="button-download-pdf"
          >
            {pdfLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating PDF...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Download className="w-4 h-4" />
                Download PDF Report
              </span>
            )}
          </Button>
        </div>

        <Card className="mt-6 mb-6 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-3">
              <Mail className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-medium text-foreground">Email This Report</span>
            </div>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="Enter email address"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleEmailReport()}
                className="flex-1"
                data-testid="input-email-report"
              />
              <Button
                onClick={handleEmailReport}
                disabled={emailSending || emailSent || !emailInput}
                className="gap-2 shrink-0"
                data-testid="button-email-report"
              >
                {emailSending ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Sending</>
                ) : emailSent ? (
                  <><Check className="w-4 h-4" /> Sent!</>
                ) : (
                  <><Mail className="w-4 h-4" /> Send</>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="mt-10 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 border border-blue-200/60 dark:border-blue-800/40 p-6 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
              <Satellite className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-foreground">Powered by Skywalk</span>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Instant satellite roof measurements for roofing professionals.
          </p>
          <Button asChild className="gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700">
            <a href="/roof" data-testid="link-cta-get-report">
              Get Your Own Roof Report <ArrowRight className="w-4 h-4" />
            </a>
          </Button>
        </div>

        <div className="text-center mt-6 space-y-2">
          <p className="text-xs text-muted-foreground">
            Measurements powered by Google Solar API satellite data. Always verify on-site before ordering materials.
          </p>
        </div>
      </main>
    </div>
  );
}
