import { useState, useEffect, useRef } from "react";
import {
  Loader2, CheckCircle2, XCircle, FileDown, BookOpen,
  Home, AlertTriangle, RefreshCw, Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { generatePDFBase64 } from "@/lib/pdf-generator";
import type { Measurement, RoofingBreakdown, CostEstimate } from "@shared/schema";
import { TIER_LABELS, TIER_DESCRIPTIONS } from "@shared/schema";
import type { PricingTier } from "@shared/schema";

type Stage = "measuring" | "done" | "error";
type WasteFactor = 0.10 | 0.15;

interface MeasureResponse extends Measurement {
  complexity?: {
    isComplex: boolean;
    suggestedWaste: number;
    reason: string;
  };
  cached?: boolean;
}

const TIER_COLORS: Record<PricingTier, string> = {
  good: "border-green-400 bg-green-50 dark:bg-green-950/30",
  better: "border-blue-400 bg-blue-50 dark:bg-blue-950/30",
  best: "border-purple-400 bg-purple-50 dark:bg-purple-950/30",
};

const TIER_SELECTED: Record<PricingTier, string> = {
  good: "ring-2 ring-green-500",
  better: "ring-2 ring-blue-500",
  best: "ring-2 ring-purple-500",
};

const TIER_BADGE: Record<PricingTier, string> = {
  good: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  better: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
  best: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300",
};

function fmtCurrency(n: number) {
  return `$${n.toLocaleString("en-AU", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export default function EmbedPage() {
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [stage, setStage] = useState<Stage>("measuring");
  const [measurement, setMeasurement] = useState<MeasureResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  // User selections
  const [wasteFactor, setWasteFactor] = useState<WasteFactor>(0.10);
  const [selectedTier, setSelectedTier] = useState<PricingTier>("better");
  const [recalculating, setRecalculating] = useState(false);
  const [costEstimates, setCostEstimates] = useState<CostEstimate[]>([]);

  // Actions
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [remeasuring, setRemeasuring] = useState(false);

  const didMeasure = useRef(false);

  function applyMeasurement(data: MeasureResponse) {
    setMeasurement(data);
    const estimates = (data.costEstimates ?? []) as CostEstimate[];
    setCostEstimates(estimates);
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

  async function handleRecalculate(newWaste: WasteFactor, newTier: PricingTier) {
    if (!token || !measurement) return;
    setRecalculating(true);
    try {
      const r = await fetch("/api/sm8/recalculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, wasteFactor: newWaste, tier: newTier }),
      });
      if (!r.ok) return;
      const updated = await r.json() as Measurement;
      setMeasurement((prev) => prev ? { ...prev, ...updated } : prev);
      setCostEstimates((updated.costEstimates as CostEstimate[]) ?? []);
    } finally {
      setRecalculating(false);
    }
  }

  function changeWaste(val: WasteFactor) {
    setWasteFactor(val);
    handleRecalculate(val, selectedTier);
  }

  function changeTier(val: PricingTier) {
    setSelectedTier(val);
  }

  const breakdown = measurement?.roofingBreakdown as RoofingBreakdown | undefined;
  const selectedEstimate = costEstimates.find((e) => e.tier === selectedTier);

  async function handleDownload() {
    if (!measurement || !breakdown) return;
    setDownloading(true);
    try {
      const b64 = await generatePDFBase64(measurement, breakdown, costEstimates, selectedTier);
      const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `RoofM8-${measurement.jobId ?? "report"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* ignore */ }
    finally { setDownloading(false); }
  }

  async function handlePostDiary() {
    if (!measurement || !breakdown) return;
    setPosting(true);
    try {
      const b64 = await generatePDFBase64(measurement, breakdown, costEstimates, selectedTier);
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

  return (
    <div className="min-h-screen bg-background p-3">
      <div className="w-full max-w-sm mx-auto space-y-3">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Home className="w-4 h-4 text-primary" />
            <span className="font-bold text-base tracking-tight">RoofM8</span>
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

        {/* Measuring state */}
        {stage === "measuring" && (
          <div className="rounded-xl border bg-card p-8 flex flex-col items-center gap-4 text-center shadow-sm">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <div>
              <p className="font-semibold">Measuring roof…</p>
              <p className="text-sm text-muted-foreground mt-1">
                Pulling satellite data. This takes a few seconds.
              </p>
            </div>
          </div>
        )}

        {/* Error state */}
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
            {/* Address + badge */}
            <div className="rounded-xl border bg-card px-4 py-3 shadow-sm">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight truncate">{measurement.address}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {measurement.totalSqFt.toLocaleString()} sq ft total area
                    {measurement.cached && " · Previously measured"}
                  </p>
                </div>
              </div>
            </div>

            {/* Waste factor selector */}
            <div className="rounded-xl border bg-card p-3 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Waste Factor</p>
                {measurement.complexity && (
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Info className="w-3 h-3" />
                    <span className="hidden sm:inline">{measurement.complexity.reason}</span>
                    <span className="sm:hidden">{measurement.complexity.isComplex ? "Complex" : "Simple"} roof</span>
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
                      wasteFactor === val
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-primary/50"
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

            {/* Materials grid */}
            <div className="rounded-xl border bg-card p-3 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Materials</p>
              <div className="grid grid-cols-2 gap-1.5">
                <Metric label="Shingle Squares" value={`${breakdown.shingleSquaresWithWaste} sq`} />
                <Metric label="Underlayment" value={`${breakdown.shingleSquares} sq`} />
                <Metric label="Ridge / Hip Cap" value={`${breakdown.ridgeHipLinFt} lin ft`} />
                <Metric label="Drip Edge" value={`${breakdown.dripEdgeLinFt} lin ft`} />
                <Metric label="Starter Shingles" value={`${breakdown.starterBundles} bdls`} />
                <Metric label="Step Flashing" value={`${breakdown.stepFlashingLinFt} lin ft`} />
              </div>
              {Array.isArray(breakdown.pipeBoots) && breakdown.pipeBoots.length > 0 && (
                <div className="mt-1.5 pt-1.5 border-t">
                  <p className="text-[10px] text-muted-foreground">
                    Pipe boots: {breakdown.pipeBoots.map((b) => `${b.quantity}×${b.size}`).join(", ")}
                  </p>
                </div>
              )}
            </div>

            {/* Tier selector + cost */}
            {costEstimates.length > 0 && (
              <div className="rounded-xl border bg-card p-3 shadow-sm space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pricing Tier</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["good", "better", "best"] as PricingTier[]).map((tier) => {
                    const estimate = costEstimates.find((e) => e.tier === tier);
                    const isSelected = selectedTier === tier;
                    return (
                      <button
                        key={tier}
                        onClick={() => changeTier(tier)}
                        data-testid={`button-tier-${tier}`}
                        className={`rounded-lg border p-2 text-center transition-all ${TIER_COLORS[tier]} ${isSelected ? TIER_SELECTED[tier] : "hover:opacity-80"}`}
                      >
                        <p className="text-xs font-bold">{TIER_LABELS[tier]}</p>
                        {estimate && (
                          <p className="text-sm font-semibold mt-0.5">{fmtCurrency(estimate.subtotal)}</p>
                        )}
                        <p className="text-[9px] text-muted-foreground mt-0.5 leading-tight">{TIER_DESCRIPTIONS[tier]}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Selected tier line items */}
                {selectedEstimate && (
                  <div className="rounded-lg bg-muted/40 p-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        {TIER_LABELS[selectedTier]} — Line Items
                      </span>
                      <Badge className={`text-[9px] py-0 px-1.5 ${TIER_BADGE[selectedTier]}`}>
                        {fmtCurrency(selectedEstimate.subtotal)} ex GST
                      </Badge>
                    </div>
                    {selectedEstimate.lines.map((line) => (
                      <div key={line.material} className="flex items-center justify-between text-[10px]">
                        <span className="text-muted-foreground">{line.material}</span>
                        <span className="font-medium tabular-nums">{fmtCurrency(line.total)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[9px] text-muted-foreground">
                  Materials only · Labour, disposal &amp; GST excluded
                </p>
              </div>
            )}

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
                {downloading ? "Generating…" : "Download PDF Report"}
              </Button>

              {posted ? (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-green-300 bg-green-50 dark:bg-green-950/30 px-4 py-2.5 text-sm text-green-700 dark:text-green-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  PDF posted to job diary
                </div>
              ) : (
                <Button
                  onClick={handlePostDiary}
                  disabled={posting}
                  className="w-full"
                  data-testid="button-post-diary"
                >
                  {posting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <BookOpen className="w-4 h-4 mr-2" />}
                  {posting ? "Posting…" : "Post PDF to Job Diary"}
                </Button>
              )}
            </div>

            {/* Disclaimer */}
            <div className="flex items-start gap-1.5 text-[10px] text-muted-foreground pb-2">
              <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
              <span>Satellite estimates only. Verify on-site before ordering.</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/40 px-2.5 py-1.5">
      <p className="text-[9px] uppercase tracking-wide text-muted-foreground font-medium">{label}</p>
      <p className="text-xs font-semibold mt-0.5">{value}</p>
    </div>
  );
}
