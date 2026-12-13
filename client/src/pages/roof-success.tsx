import { useState, useEffect, useMemo } from "react";
import { Satellite, Download, ArrowLeft, CheckCircle, Loader2, MapPin, Ruler, Layers, Calendar, Share2, Check, Minus, Gift, Copy, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { generatePDF } from "@/lib/pdf-generator";
import { useToast } from "@/hooks/use-toast";
import { MaterialComparisonTable, CostEstimator } from "@/components/material-comparison";
import type { Measurement, RoofingBreakdown, RoofGeometry, MaterialPresetName } from "@shared/schema";
import { materialPresetsData, materialPresetNames } from "@shared/schema";

interface PurchaseResult {
  status: "complete" | "pending";
  purchase: {
    email: string;
    address: string;
    stripePaymentStatus: string;
  };
  measurement?: Measurement;
  referralCode?: string;
}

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

export default function RoofSuccess() {
  const [result, setResult] = useState<PurchaseResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [referralCopied, setReferralCopied] = useState(false);
  const { toast } = useToast();
  const [selectedPreset, setSelectedPreset] = useState<MaterialPresetName>("asphalt_shingle");

  const token = new URLSearchParams(window.location.search).get("token");

  useEffect(() => {
    const m = result?.measurement;
    document.title = m ? `Roof Report — ${m.address} — Skywalk` : "Processing — Skywalk";
  }, [result]);

  useEffect(() => {
    if (!token) {
      setError("Missing purchase token");
      setLoading(false);
      return;
    }

    let attempts = 0;
    const maxAttempts = 30;

    async function poll() {
      try {
        const res = await fetch(`/api/public/purchase/${token}`);
        if (!res.ok) {
          throw new Error("Purchase not found");
        }
        const data: PurchaseResult = await res.json();

        if (data.status === "complete" && data.measurement) {
          setResult(data);
          setLoading(false);
          return;
        }

        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, 2000);
        } else {
          setError("Your payment is being processed. Please refresh this page in a moment.");
          setLoading(false);
        }
      } catch (err: any) {
        setError(err.message || "Failed to load results");
        setLoading(false);
      }
    }

    poll();
  }, [token]);

  const measurement = result?.measurement;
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

  async function handleResendEmail() {
    if (!token || resendLoading) return;
    setResendLoading(true);
    try {
      const res = await fetch("/api/public/resend-report-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ message: "Failed to resend email" }));
        throw new Error(data.message);
      }
      setResendSent(true);
      toast({ title: "Email Sent", description: `Report email resent to ${result?.purchase.email}` });
      setTimeout(() => setResendSent(false), 5000);
    } catch (err: any) {
      toast({ title: "Failed", description: err.message || "Could not resend email", variant: "destructive" });
    } finally {
      setResendLoading(false);
    }
  }

  function handleShareReport() {
    const shareToken = (result?.measurement as any)?.shareToken;
    if (!shareToken) return;
    const shareUrl = `${window.location.origin}/report/${shareToken}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      toast({ title: "Link Copied", description: "Shareable report link copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      toast({ title: "Copy Failed", description: "Could not copy link.", variant: "destructive" });
    });
  }

  const progressSteps = [
    { label: "Locating property...", duration: 3000 },
    { label: "Fetching satellite imagery...", duration: 4000 },
    { label: "Detecting roof segments...", duration: 5000 },
    { label: "Calculating pitch angles...", duration: 4000 },
    { label: "Computing measurements...", duration: 4000 },
    { label: "Generating materials estimate...", duration: 3000 },
    { label: "Finalizing report...", duration: 6000 },
  ];

  const [progressIdx, setProgressIdx] = useState(0);

  useEffect(() => {
    if (!loading) return;
    const step = progressSteps[progressIdx];
    if (!step) return;
    const timer = setTimeout(() => {
      setProgressIdx((prev) => Math.min(prev + 1, progressSteps.length - 1));
    }, step.duration);
    return () => clearTimeout(timer);
  }, [loading, progressIdx]);

  if (loading) {
    const progressPercent = Math.min(((progressIdx + 1) / progressSteps.length) * 100, 95);
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-6 max-w-sm w-full">
          <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center mx-auto">
            <Satellite className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-pulse" />
          </div>
          <h1 className="text-xl font-bold text-foreground" data-testid="text-loading-title">Measuring Your Roof...</h1>
          <div className="space-y-3">
            <div className="w-full bg-secondary/50 rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${progressPercent}%` }}
                data-testid="progress-bar"
              />
            </div>
            <p className="text-sm text-muted-foreground animate-pulse" data-testid="text-loading-step">
              {progressSteps[progressIdx]?.label ?? "Processing..."}
            </p>
          </div>
          <Loader2 className="w-5 h-5 animate-spin text-blue-600 mx-auto" />
        </div>
      </div>
    );
  }

  if (error || !measurement) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col items-center justify-center px-4">
          <div className="text-center space-y-4 max-w-sm">
          <h1 className="text-xl font-bold text-foreground">{error || "Loading your results..."}</h1>
          <Button variant="outline" onClick={() => window.location.reload()} data-testid="button-retry">
            Refresh
          </Button>
          <div>
            <a href="/roof" className="text-sm text-blue-600 hover:underline">
              <ArrowLeft className="w-3 h-3 inline mr-1" />
              Back to Skywalk
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <header className="px-4 py-4 flex items-center justify-between max-w-2xl mx-auto">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
              <Satellite className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-foreground">Skywalk</span>
          </div>
          <a href="/roof" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            New Measurement
          </a>
        </header>

        <main className="px-4 pb-12 max-w-2xl mx-auto">
        <p className="rounded-md border p-3 text-sm text-foreground">Planning only. Verify roof area on site. Edge lengths, penetrations and edge-based materials are allowances, not aerial measurements.</p>
          <div className="flex items-center gap-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 mb-6">
            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-800 dark:text-green-200">Payment Confirmed</p>
              <p className="text-xs text-green-600 dark:text-green-400">Your roof measurement is ready</p>
            </div>
          </div>

          {result?.referralCode && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6" data-testid="card-referral-code">
              <div className="flex items-start gap-3">
                <Gift className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-1">Share & Save</p>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mb-3">
                    Share your referral code with friends — they get $10 off their report, and you earn a $10 credit toward your next one.
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="bg-white dark:bg-slate-700 border border-blue-200 dark:border-blue-700 rounded-md px-3 py-1.5 text-sm font-mono font-bold text-blue-800 dark:text-blue-200" data-testid="text-referral-code">
                      {result.referralCode}
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      data-testid="button-copy-referral"
                      onClick={() => {
                        navigator.clipboard.writeText(result.referralCode!).then(() => {
                          setReferralCopied(true);
                          toast({ title: "Copied!", description: "Referral code copied to clipboard." });
                          setTimeout(() => setReferralCopied(false), 2000);
                        });
                      }}
                    >
                      {referralCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {referralCopied ? "Copied" : "Copy"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mb-6">
            <h1 className="text-xl font-bold text-foreground mb-1" data-testid="text-address">{measurement.address}</h1>
            <p className="text-sm text-muted-foreground">Measured {measurement.createdAt ? new Date(measurement.createdAt).toLocaleDateString() : "today"}</p>
            {measurement.imageryDate && !isNaN(new Date(measurement.imageryDate + "T00:00:00").getTime()) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1" data-testid="text-imagery-date">
                <Calendar className="w-3 h-3" />
                Satellite imagery date: {new Date(measurement.imageryDate + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
              </p>
            )}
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

          <Card className="mb-6 border-border/50">
            <CardContent className="pt-4">
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <Label htmlFor="public-material-preset" className="text-sm font-medium">Material Type</Label>
                <Select
                  value={selectedPreset}
                  onValueChange={(val) => setSelectedPreset(val as MaterialPresetName)}
                >
                  <SelectTrigger className="w-[200px]" id="public-material-preset" data-testid="select-material-preset">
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

          <LinearMeasurementsCard geometry={measurement.roofGeometry as RoofGeometry | null} />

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

            {(measurement as any)?.shareToken && (
              <Button
                variant="outline"
                onClick={handleShareReport}
                className="w-full h-10 gap-2"
                data-testid="button-share-report"
              >
                {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                {copied ? "Link Copied!" : "Share Report"}
              </Button>
            )}

            <Button
              variant="outline"
              onClick={handleResendEmail}
              disabled={resendLoading || resendSent}
              className="w-full h-10 gap-2"
              data-testid="button-resend-email"
            >
              {resendLoading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Sending...</>
              ) : resendSent ? (
                <><Check className="w-4 h-4" /> Email Sent!</>
              ) : (
                <><Mail className="w-4 h-4" /> Resend Report Email</>
              )}
            </Button>

            <div className="text-center">
              <a href="/roof" className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1" data-testid="link-new-measurement">
                <ArrowLeft className="w-3 h-3" />
                Measure Another Roof
              </a>
            </div>
          </div>

          <div className="text-center mt-8 space-y-2">
            <p className="text-xs text-muted-foreground">
              Measurements powered by Google Solar API satellite data. Always verify on-site before ordering materials.
            </p>
            <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
              <a href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</a>
              <span>·</span>
              <a href="/terms" className="hover:text-foreground transition-colors">Terms of Service</a>
            </div>
          </div>
        </main>
      </div>
    </>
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
