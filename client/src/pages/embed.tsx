import { useState, useEffect, useRef } from "react";
import { Loader2, CheckCircle2, XCircle, FileDown, BookOpen, Home, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generatePDFBase64 } from "@/lib/pdf-generator";
import type { Measurement, RoofingBreakdown } from "@shared/schema";

type Stage = "measuring" | "done" | "error";

export default function EmbedPage() {
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [stage, setStage] = useState<Stage>("measuring");
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const didMeasure = useRef(false);

  useEffect(() => {
    if (!token) {
      setErrorMsg("No session token. Please close this window and click Measure Roof again.");
      setStage("error");
      return;
    }
    if (didMeasure.current) return;
    didMeasure.current = true;

    fetch("/api/sm8/measure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        if (!r.ok) {
          const j = await r.json().catch(() => ({ message: "Measurement failed" }));
          throw new Error(j.message ?? "Measurement failed");
        }
        return r.json() as Promise<Measurement>;
      })
      .then((m) => {
        setMeasurement(m);
        setStage("done");
      })
      .catch((e: unknown) => {
        setErrorMsg(e instanceof Error ? e.message : "Measurement failed");
        setStage("error");
      });
  }, [token]);

  const breakdown = measurement?.roofingBreakdown as RoofingBreakdown | undefined;

  async function handleDownload() {
    if (!measurement || !breakdown) return;
    setDownloading(true);
    try {
      const b64 = await generatePDFBase64(measurement, breakdown);
      const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `RoofM8-${measurement.jobId ?? "report"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    } finally {
      setDownloading(false);
    }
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

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4">

        {/* Header */}
        <div className="flex items-center gap-2 mb-1">
          <Home className="w-5 h-5 text-primary" />
          <span className="font-bold text-lg tracking-tight">RoofM8</span>
        </div>

        {/* Measuring state */}
        {stage === "measuring" && (
          <div className="rounded-xl border bg-card p-6 flex flex-col items-center gap-4 text-center shadow-sm">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <div>
              <p className="font-semibold text-base">Measuring roof…</p>
              <p className="text-sm text-muted-foreground mt-1">
                Pulling satellite data and calculating materials. This takes a few seconds.
              </p>
            </div>
          </div>
        )}

        {/* Error state */}
        {stage === "error" && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 flex flex-col items-center gap-3 text-center shadow-sm">
            <XCircle className="w-10 h-10 text-destructive" />
            <div>
              <p className="font-semibold text-base text-destructive">Measurement failed</p>
              <p className="text-sm text-muted-foreground mt-1">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Success state */}
        {stage === "done" && measurement && breakdown && (
          <>
            <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
                <p className="font-semibold text-sm leading-tight">{measurement.address}</p>
              </div>

              {/* Key metrics grid */}
              <div className="grid grid-cols-2 gap-2">
                <Metric label="Total Area" value={`${measurement.totalSqFt.toLocaleString()} sq ft`} />
                <Metric label="Shingle Squares" value={`${breakdown.shingleSquaresWithWaste} sq`} />
                <Metric label="Ridge / Hip Cap" value={`${breakdown.ridgeHipLinFt} lin ft`} />
                <Metric label="Drip Edge" value={`${breakdown.dripEdgeLinFt} lin ft`} />
                <Metric label="Starter Shingles" value={`${breakdown.starterBundles} bundles`} />
                <Metric label="Step Flashing" value={`${breakdown.stepFlashingLinFt} lin ft`} />
              </div>

              {/* Pitch info */}
              {Array.isArray(measurement.pitchData) && (measurement.pitchData as unknown[]).length > 0 && (
                <div className="text-xs text-muted-foreground border-t pt-3">
                  <span className="font-medium">Pitch:</span>{" "}
                  {(measurement.pitchData as Array<{ pitch: number; area: number }>)
                    .map((p) => `${p.pitch}/12`)
                    .join(", ")}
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
                {downloading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4 mr-2" />
                )}
                {downloading ? "Generating PDF…" : "Download PDF Report"}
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
                  {posting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <BookOpen className="w-4 h-4 mr-2" />
                  )}
                  {posting ? "Posting to Diary…" : "Post PDF to Job Diary"}
                </Button>
              )}
            </div>

            {/* Disclaimer */}
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>
                Measurements are estimates from satellite imagery. Always verify on-site before ordering materials.
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">{label}</p>
      <p className="text-sm font-semibold mt-0.5">{value}</p>
    </div>
  );
}
