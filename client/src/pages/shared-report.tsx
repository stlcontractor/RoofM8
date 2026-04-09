import { useState, useEffect } from "react";
import { Satellite, Download, Loader2, MapPin, Ruler, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { generatePDF } from "@/lib/pdf-generator";
import type { Measurement, RoofingBreakdown } from "@shared/schema";

export default function SharedReport() {
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);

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

  async function handleDownloadPDF() {
    if (!measurement) return;
    setPdfLoading(true);
    try {
      await generatePDF(measurement, measurement.roofingBreakdown as RoofingBreakdown);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setPdfLoading(false);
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

  const breakdown = measurement.roofingBreakdown as RoofingBreakdown | undefined;
  const pitchData = measurement.pitchData as Array<{ side: string; pitch: number; areaSqFt?: number }> | undefined;

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <header className="px-4 py-4 flex items-center justify-between max-w-2xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
            <Satellite className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold text-foreground">Skywalk</span>
        </div>
        <span className="text-xs text-muted-foreground bg-secondary/60 px-2 py-1 rounded-full">Shared Report</span>
      </header>

      <main className="px-4 pb-12 max-w-2xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-foreground mb-1" data-testid="text-address">{measurement.address}</h1>
          <p className="text-sm text-muted-foreground">
            Measured {measurement.createdAt ? new Date(measurement.createdAt).toLocaleDateString() : "today"}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-border/50 p-3 text-center">
            <Ruler className="w-4 h-4 text-blue-600 mx-auto mb-1" />
            <p className="text-lg font-bold text-foreground" data-testid="text-total-sqft">{measurement.totalSqFt.toLocaleString()}</p>
            <p className="text-[10px] text-muted-foreground">Total sq ft</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-border/50 p-3 text-center">
            <Layers className="w-4 h-4 text-blue-600 mx-auto mb-1" />
            <p className="text-lg font-bold text-foreground" data-testid="text-squares">{breakdown?.shingleSquaresWithWaste ?? "—"}</p>
            <p className="text-[10px] text-muted-foreground">Squares (w/ waste)</p>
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

        {breakdown && (
          <Card className="mb-6 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Materials Estimate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {[
                  { label: "Shingles (incl. waste)", value: `${breakdown.shingleSquaresWithWaste} squares` },
                  { label: "Underlayment", value: `${breakdown.shingleSquares} squares` },
                  { label: "Ridge & Hip Cap", value: `${breakdown.ridgeHipLinFt} lin ft` },
                  { label: "Drip Edge", value: `${breakdown.dripEdgeLinFt} lin ft` },
                  { label: "Starter Shingles", value: `${breakdown.starterLinFt} lin ft (${breakdown.starterBundles} bundles)` },
                  ...(breakdown.stepFlashingLinFt > 0 ? [{ label: "Step Flashing", value: `${breakdown.stepFlashingLinFt} lin ft` }] : []),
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

        <div className="text-center mt-8 space-y-2">
          <p className="text-xs text-muted-foreground">
            Measurements powered by Google Solar API satellite data. Always verify on-site before ordering materials.
          </p>
        </div>
      </main>
    </div>
  );
}
