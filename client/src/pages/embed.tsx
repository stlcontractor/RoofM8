import { useState, useEffect, useRef } from "react";
import {
  Loader2, CheckCircle2, XCircle, FileDown, BookOpen,
  Home, AlertTriangle, RefreshCw, Info, MapPin, ChevronDown, ChevronUp,
  Pencil, RotateCcw, ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generatePDFBase64 } from "@/lib/pdf-generator";
import type { Measurement, RoofingBreakdown } from "@shared/schema";

type Stage = "measuring" | "done" | "error";
type WasteFactor = 0.10 | 0.15;
interface PitchEntry { side: string; pitch: number; areaSqFt?: number }

interface MeasureResponse extends Measurement {
  complexity?: { isComplex: boolean; suggestedWaste: number; reason: string };
  cached?: boolean;
}

export default function EmbedPage() {
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [stage, setStage] = useState<Stage>("measuring");
  const [measurement, setMeasurement] = useState<MeasureResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const [wasteFactor, setWasteFactor] = useState<WasteFactor>(0.10);
  const [recalculating, setRecalculating] = useState(false);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [remeasuring, setRemeasuring] = useState(false);
  const [quotingStatus, setQuotingStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [quoteError, setQuoteError] = useState("");

  const [showPitch, setShowPitch] = useState(false);
  const [showOverride, setShowOverride] = useState(false);
  const [overrideSqFt, setOverrideSqFt] = useState("");
  const [overrideRidgeHip, setOverrideRidgeHip] = useState("");
  const [overrideDripEdge, setOverrideDripEdge] = useState("");
  const [overriding, setOverriding] = useState(false);
  const [isOverridden, setIsOverridden] = useState(false);

  const didMeasure = useRef(false);

  function applyMeasurement(data: MeasureResponse) {
    setMeasurement(data);
    const suggestedWaste = data.complexity?.suggestedWaste ?? 0.10;
    setWasteFactor(suggestedWaste === 0.15 ? 0.15 : 0.10);
    setStage("done");
  }

  function triggerMeasure(forceRemeasure = false) {
    if (!token) {
      setErrorMsg("No session token. Please close this window and click Measure Roof again.");
      setStage("error");
      return;
    }
    if (forceRemeasure) setRemeasuring(true);
    else setStage("measuring");
    setIsOverridden(false);

    fetch("/api/sm8/measure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        if (!r.ok) {
          const j = await r.json().catch(() => ({ message: "Measurement failed" }));
          throw new Error((j as { message?: string }).message ?? "Measurement failed");
        }
        return r.json() as Promise<MeasureResponse>;
      })
      .then((m) => applyMeasurement(m))
      .catch((e: unknown) => {
        setErrorMsg(e instanceof Error ? e.message : "Measurement failed");
        setStage("error");
      })
      .finally(() => setRemeasuring(false));
  }

  useEffect(() => {
    if (didMeasure.current) return;
    didMeasure.current = true;
    triggerMeasure();
  }, []);

  async function handleRecalculate(newWaste: WasteFactor) {
    if (!token || !measurement) return;
    setRecalculating(true);
    try {
      const r = await fetch("/api/sm8/recalculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, wasteFactor: newWaste }),
      });
      if (!r.ok) return;
      const updated = await r.json() as Measurement;
      setMeasurement((prev) => prev ? { ...prev, ...updated } : prev);
    } finally {
      setRecalculating(false);
    }
  }

  function changeWaste(val: WasteFactor) {
    setWasteFactor(val);
    handleRecalculate(val);
  }

  async function handleApplyOverride() {
    if (!token || !measurement) return;
    setOverriding(true);
    try {
      const overrides: Record<string, number> = {};
      const sqFtVal = parseFloat(overrideSqFt);
      const ridgeVal = parseFloat(overrideRidgeHip);
      const dripVal = parseFloat(overrideDripEdge);
      if (!isNaN(sqFtVal) && sqFtVal > 0) overrides.totalSqFt = sqFtVal;
      if (!isNaN(ridgeVal) && ridgeVal >= 0) overrides.ridgeHipLinFt = ridgeVal;
      if (!isNaN(dripVal) && dripVal >= 0) overrides.dripEdgeLinFt = dripVal;

      if (Object.keys(overrides).length === 0) return;

      const r = await fetch("/api/sm8/override", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, overrides }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message ?? "Override failed");
      }
      const updated = await r.json() as Measurement;
      setMeasurement((prev) => prev ? { ...prev, ...updated } : prev);
      setIsOverridden(true);
      setShowOverride(false);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Override failed");
    } finally {
      setOverriding(false);
    }
  }

  function openOverride() {
    if (measurement) {
      const bd = measurement.roofingBreakdown as RoofingBreakdown | undefined;
      setOverrideSqFt(String(measurement.totalSqFt));
      setOverrideRidgeHip(String(bd?.ridgeHipLinFt ?? ""));
      setOverrideDripEdge(String(bd?.dripEdgeLinFt ?? ""));
    }
    setShowOverride(true);
  }

  const breakdown = measurement?.roofingBreakdown as RoofingBreakdown | undefined;
  const pitchData = measurement?.pitchData as PitchEntry[] | undefined;

  async function handleDownload() {
    if (!measurement || !breakdown) return;
    setDownloading(true);
    try {
      const b64 = await generatePDFBase64(measurement, breakdown);
      const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Skywalk-${measurement.jobId ?? "report"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* ignore */ }
    finally { setDownloading(false); }
  }

  async function handlePostDiary() {
    if (!measurement || !breakdown) return;
    setPosting(true);
    try {
      const b64 = await generatePDFBase64(measurement, breakdown);
      const r = await fetch("/api/sm8/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, pdfBase64: b64 }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({ message: "Failed to post" }));
        throw new Error((j as { message?: string }).message ?? "Failed to post");
      }
      setPosted(true);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to post to diary");
    } finally {
      setPosting(false);
    }
  }

  async function handleCreateQuote() {
    if (!token) return;
    setQuotingStatus("loading");
    setQuoteError("");
    try {
      const r = await fetch("/api/sm8/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({ message: "Failed" }));
        throw new Error((j as { message?: string }).message ?? "Failed to create quote");
      }
      setQuotingStatus("done");
    } catch (e: unknown) {
      setQuoteError(e instanceof Error ? e.message : "Failed to create quote");
      setQuotingStatus("error");
    }
  }

  return (
    <div className="min-h-screen bg-background p-3">
      <div className="w-full max-w-sm mx-auto space-y-3">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Home className="w-4 h-4 text-primary" />
            <span className="font-bold text-base tracking-tight">Skywalk</span>
          </div>
          {stage === "done" && measurement && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={() => triggerMeasure(true)}
              disabled={remeasuring}
              data-testid="button-remeasure"
            >
              {remeasuring ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
              Re-measure
            </Button>
          )}
        </div>

        {/* Measuring */}
        {stage === "measuring" && (
          <div className="rounded-xl border bg-card p-8 flex flex-col items-center gap-4 text-center shadow-sm">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <div>
              <p className="font-semibold">Measuring roof…</p>
              <p className="text-sm text-muted-foreground mt-1">Pulling satellite data. This takes a few seconds.</p>
            </div>
          </div>
        )}

        {/* Error */}
        {stage === "error" && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 flex flex-col items-center gap-3 text-center shadow-sm">
            <XCircle className="w-10 h-10 text-destructive" />
            <div>
              <p className="font-semibold text-destructive">Measurement failed</p>
              <p className="text-sm text-muted-foreground mt-1">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Results */}
        {stage === "done" && measurement && breakdown && (
          <>
            {/* Satellite image + address */}
        <p className="rounded-md border p-3 text-sm text-foreground">Planning only. Verify roof area on site. Edge lengths, penetrations and edge-based materials are allowances, not aerial measurements.</p>
            <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
              {measurement.diagramUrl && (
                <div className="relative w-full bg-muted" style={{ paddingBottom: "50%" }}>
                  <img
                    src={measurement.diagramUrl}
                    alt="Satellite view of property"
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                    data-testid="img-satellite"
                  />
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-3 py-2">
                    <p className="text-white text-[10px] font-medium flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" />
                      Satellite view · Confirm this is the correct property
                    </p>
                  </div>
                </div>
              )}

              <div className="px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight truncate">{measurement.address}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <p className="text-xs text-muted-foreground">
                        {measurement.totalSqFt.toLocaleString()} sq ft
                        {measurement.cached && " · Previously measured"}
                      </p>
                      {isOverridden && (
                        <span className="text-[9px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 rounded px-1.5 py-0.5">
                          Manually adjusted
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Pitch accordion */}
                {pitchData && pitchData.length > 0 && (
                  <div className="mt-2">
                    <button
                      className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                      onClick={() => setShowPitch(!showPitch)}
                      data-testid="button-toggle-pitch"
                    >
                      {showPitch ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      {showPitch ? "Hide" : "Show"} pitch per section ({pitchData.length} faces)
                    </button>
                    {showPitch && (
                      <div className="mt-2 grid grid-cols-1 gap-1">
                        {pitchData.map((p, i) => (
                          <div key={i} className="bg-muted/50 rounded px-2 py-1 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-medium truncate">{p.side}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              {p.areaSqFt != null && (
                                <span className="text-[10px] text-muted-foreground">{p.areaSqFt.toLocaleString()} ft²</span>
                              )}
                              <span className="text-[10px] font-bold">{p.pitch}°</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Manual override */}
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              <button
                className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-muted/30 transition-colors"
                onClick={() => showOverride ? setShowOverride(false) : openOverride()}
                data-testid="button-toggle-override"
              >
                <div className="flex items-center gap-2">
                  <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground">Manually adjust measurements</span>
                </div>
                {showOverride ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
              </button>

              {showOverride && (
                <div className="px-3 pb-3 border-t pt-3 space-y-3">
                  <p className="text-[10px] text-muted-foreground">Override satellite values if measurements look incorrect. Leave blank to keep the satellite value.</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px]">Sq Ft</Label>
                      <Input
                        type="number"
                        value={overrideSqFt}
                        onChange={(e) => setOverrideSqFt(e.target.value)}
                        className="h-8 text-xs"
                        min="1"
                        data-testid="input-override-sqft"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px]">Ridge+Hip (lin ft)</Label>
                      <Input
                        type="number"
                        value={overrideRidgeHip}
                        onChange={(e) => setOverrideRidgeHip(e.target.value)}
                        className="h-8 text-xs"
                        min="0"
                        data-testid="input-override-ridgehip"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px]">Drip Edge (lin ft)</Label>
                      <Input
                        type="number"
                        value={overrideDripEdge}
                        onChange={(e) => setOverrideDripEdge(e.target.value)}
                        className="h-8 text-xs"
                        min="0"
                        data-testid="input-override-drip"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="h-7 text-xs flex-1"
                      onClick={handleApplyOverride}
                      disabled={overriding}
                      data-testid="button-apply-override"
                    >
                      {overriding ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
                      Apply Overrides
                    </Button>
                    {isOverridden && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => triggerMeasure(true)}
                        data-testid="button-restore-satellite"
                      >
                        <RotateCcw className="w-3 h-3 mr-1" />
                        Restore Satellite
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Waste factor */}
            <div className="rounded-xl border bg-card p-3 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Waste Factor</p>
                {measurement.complexity && (
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Info className="w-3 h-3" />
                    <span>{measurement.complexity.isComplex ? "Complex roof" : "Simple roof"} detected</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([0.10, 0.15] as WasteFactor[]).map((val) => (
                  <button
                    key={val}
                    onClick={() => changeWaste(val)}
                    data-testid={`button-waste-${val === 0.10 ? "10" : "15"}`}
                    className={`rounded-lg border px-3 py-2 text-left transition-all ${
                      wasteFactor === val ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50"
                    } ${recalculating ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    <p className="text-xs font-semibold">{val === 0.10 ? "Standard" : "Hip / Complex"}</p>
                    <p className="text-[10px] text-muted-foreground">{val === 0.10 ? "10% waste" : "15% waste"}</p>
                    {measurement.complexity?.suggestedWaste === val && (
                      <p className="text-[9px] text-primary font-medium mt-0.5">Auto-detected</p>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Quote summary */}
            <div className="rounded-xl border bg-card p-3 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2.5">Quote Summary</p>
              <div className="grid grid-cols-2 gap-1.5">
                <QuoteMetric label="Shingles (incl. waste)" value={breakdown.shingleSquaresWithWaste} unit="sq" highlight />
                <QuoteMetric label="Ridge & Hip Cap" value={breakdown.ridgeHipLinFt} unit="lin ft" />
                <QuoteMetric label="Drip Edge" value={breakdown.dripEdgeLinFt} unit="lin ft" />
                <QuoteMetric label="Starter Shingles" value={breakdown.starterLinFt} unit="lin ft" sub={`${breakdown.starterBundles} bundles`} />
                <QuoteMetric label="Underlayment" value={breakdown.shingleSquares} unit="sq" />
                {breakdown.stepFlashingLinFt > 0 && (
                  <QuoteMetric label="Step Flashing" value={breakdown.stepFlashingLinFt} unit="lin ft" />
                )}
              </div>
              {Array.isArray(breakdown.pipeBoots) && breakdown.pipeBoots.length > 0 && (
                <div className="mt-2 pt-2 border-t">
                  <p className="text-[10px] font-medium text-muted-foreground">
                    Pipe Boots: {breakdown.pipeBoots.map((b) => `${b.quantity}× ${b.size}`).join(", ")}
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2">
              <Button
                onClick={handleDownload}
                disabled={downloading}
                variant="outline"
                className="w-full"
                data-testid="button-download-pdf"
              >
                {downloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileDown className="w-4 h-4 mr-2" />}
                {downloading ? "Generating…" : "Download Quote PDF"}
              </Button>

              {posted ? (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-green-300 bg-green-50 dark:bg-green-950/30 px-4 py-2.5 text-sm text-green-700 dark:text-green-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Quote PDF posted to job diary
                </div>
              ) : (
                <Button onClick={handlePostDiary} disabled={posting} variant="outline" className="w-full" data-testid="button-post-diary">
                  {posting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <BookOpen className="w-4 h-4 mr-2" />}
                  {posting ? "Posting…" : "Post to Job Diary"}
                </Button>
              )}

              {/* Create SM8 Quote */}
              {quotingStatus === "done" ? (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-green-300 bg-green-50 dark:bg-green-950/30 px-4 py-2.5 text-sm text-green-700 dark:text-green-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Quote created in ServiceM8
                </div>
              ) : (
                <Button
                  onClick={handleCreateQuote}
                  disabled={quotingStatus === "loading"}
                  className="w-full"
                  data-testid="button-create-quote"
                >
                  {quotingStatus === "loading"
                    ? <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    : <ClipboardList className="w-4 h-4 mr-2" />}
                  {quotingStatus === "loading" ? "Creating Quote…" : "Create Quote in ServiceM8"}
                </Button>
              )}
              {quotingStatus === "error" && quoteError && (
                <p className="text-[10px] text-destructive text-center">{quoteError}</p>
              )}
            </div>

            {/* Disclaimer */}
            <div className="flex items-start gap-1.5 text-[10px] text-muted-foreground pb-2">
              <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
              <span>Satellite estimates only. Verify on-site before ordering materials.</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function QuoteMetric({ label, value, unit, sub, highlight }: {
  label: string; value: number; unit: string; sub?: string; highlight?: boolean;
}) {
  return (
    <div className={`rounded-md px-2.5 py-2 ${highlight ? "bg-primary/8 border border-primary/20" : "bg-muted/40"}`}>
      <p className="text-[9px] uppercase tracking-wide text-muted-foreground font-medium">{label}</p>
      <p className={`text-sm font-bold mt-0.5 tabular-nums ${highlight ? "text-primary" : ""}`}>
        {value} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
      </p>
      {sub && <p className="text-[9px] text-muted-foreground">{sub}</p>}
    </div>
  );
}
