import { useState, useCallback } from "react";
import { Layers, X, CheckCircle2, XCircle, Loader2, AlertTriangle, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { queryClient } from "@/lib/queryClient";
import { api } from "@shared/routes";

type BatchResult = {
  address: string;
  status: "success" | "error";
  measurementId?: number;
  error?: string;
};

type Step = "input" | "preview" | "processing" | "results";

export function BatchMeasureModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [step, setStep] = useState<Step>("input");
  const [rawText, setRawText] = useState("");
  const [addresses, setAddresses] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<BatchResult[]>([]);
  const [summary, setSummary] = useState<{ total: number; success: number; errors: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const remaining = user
    ? user.team
      ? (user.team.measurementsLimit ?? 50) - (user.team.measurementsUsed ?? 0)
      : (user.measurementsLimit ?? 10) - (user.measurementsUsed ?? 0)
    : 0;

  const reset = useCallback(() => {
    setStep("input");
    setRawText("");
    setAddresses([]);
    setProgress(0);
    setResults([]);
    setSummary(null);
    setIsProcessing(false);
  }, []);

  const handleClose = useCallback((open: boolean) => {
    if (!open && !isProcessing) {
      reset();
    }
    if (!isProcessing) {
      onOpenChange(open);
    }
  }, [isProcessing, onOpenChange, reset]);

  const parseAddresses = useCallback(() => {
    const parsed = rawText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const unique = Array.from(new Set(parsed));
    setAddresses(unique);
    setStep("preview");
  }, [rawText]);

  const removeAddress = useCallback((index: number) => {
    setAddresses((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const [currentIndex, setCurrentIndex] = useState(0);

  const processBatch = useCallback(async () => {
    if (addresses.length === 0) return;

    setStep("processing");
    setIsProcessing(true);
    setProgress(0);
    setCurrentIndex(0);

    const batchResults: BatchResult[] = [];
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < addresses.length; i++) {
      setCurrentIndex(i);
      setProgress(Math.round((i / addresses.length) * 100));

      try {
        const res = await fetch(api.measurements.create.path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address: addresses[i] }),
          credentials: "include",
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({ message: "Measurement failed" }));
          throw new Error(errData.message || "Measurement failed");
        }

        const measurement = await res.json();
        batchResults.push({ address: addresses[i], status: "success", measurementId: measurement.id });
        successCount++;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Measurement failed";
        batchResults.push({ address: addresses[i], status: "error", error: message });
        errorCount++;
      }
    }

    setResults(batchResults);
    setSummary({ total: addresses.length, success: successCount, errors: errorCount });
    setProgress(100);
    setStep("results");
    setIsProcessing(false);

    queryClient.invalidateQueries({ queryKey: [api.measurements.list.path] });
    queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });

    if (successCount > 0) {
      toast({
        title: "Batch Complete",
        description: `${successCount} of ${addresses.length} measurements created successfully.`,
      });
    }
  }, [addresses, toast]);

  const retryFailed = useCallback(() => {
    const failedAddresses = results.filter((r) => r.status === "error").map((r) => r.address);
    setAddresses(failedAddresses);
    setResults([]);
    setSummary(null);
    setStep("preview");
  }, [results]);

  const exceedsLimit = addresses.length > remaining;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col" data-testid="batch-measure-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" />
            Batch Measure
          </DialogTitle>
          <DialogDescription>
            Measure multiple properties at once by pasting addresses below.
          </DialogDescription>
        </DialogHeader>

        {step === "input" && (
          <div className="flex flex-col gap-4">
            <div>
              <Textarea
                placeholder={"123 Main St, Springfield, IL\n456 Oak Ave, Chicago, IL\n789 Pine Rd, Dallas, TX"}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="min-h-[160px] text-sm font-mono"
                data-testid="textarea-batch-addresses"
              />
              <p className="text-xs text-muted-foreground mt-2">
                One address per line. You have <span className="font-semibold">{remaining}</span> measurements remaining.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => handleClose(false)} data-testid="button-batch-cancel">
                Cancel
              </Button>
              <Button
                onClick={parseAddresses}
                disabled={rawText.trim().length === 0}
                data-testid="button-batch-preview"
              >
                Preview List
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "preview" && (
          <div className="flex flex-col gap-4 flex-1 overflow-hidden">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {addresses.length} {addresses.length === 1 ? "address" : "addresses"} to measure
              </p>
              {exceedsLimit && (
                <Badge variant="destructive" className="text-xs" data-testid="badge-limit-exceeded">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  Exceeds limit ({remaining} left)
                </Badge>
              )}
            </div>
            <ScrollArea className="flex-1 max-h-[300px] border rounded-md">
              <div className="p-2 space-y-1">
                {addresses.map((addr, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-muted/50 text-sm group"
                    data-testid={`preview-address-${i}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-xs text-muted-foreground font-mono shrink-0">{i + 1}.</span>
                      <span className="truncate">{addr}</span>
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                      onClick={() => removeAddress(i)}
                      data-testid={`button-remove-address-${i}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setStep("input")} data-testid="button-batch-back">
                Back
              </Button>
              <Button
                onClick={processBatch}
                disabled={addresses.length === 0 || exceedsLimit}
                data-testid="button-measure-all"
              >
                Measure All ({addresses.length})
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "processing" && (
          <div className="flex flex-col items-center gap-6 py-8">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <div className="text-center space-y-2 w-full">
              <p className="text-sm font-medium" data-testid="text-processing-status">
                {currentIndex + 1} of {addresses.length} — Measuring...
              </p>
              <p className="text-xs text-muted-foreground truncate px-4" data-testid="text-current-address">
                {addresses[currentIndex]}
              </p>
              <Progress value={progress} className="w-full mt-4" data-testid="progress-batch" />
            </div>
          </div>
        )}

        {step === "results" && summary && (
          <div className="flex flex-col gap-4 flex-1 overflow-hidden">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant="secondary" className="text-xs" data-testid="badge-total">
                {summary.total} total
              </Badge>
              {summary.success > 0 && (
                <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 text-xs" data-testid="badge-success">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  {summary.success} succeeded
                </Badge>
              )}
              {summary.errors > 0 && (
                <Badge variant="destructive" className="text-xs" data-testid="badge-errors">
                  <XCircle className="w-3 h-3 mr-1" />
                  {summary.errors} failed
                </Badge>
              )}
            </div>
            <ScrollArea className="flex-1 max-h-[300px] border rounded-md">
              <div className="p-2 space-y-1">
                {results.map((result, i) => (
                  <div
                    key={i}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${
                      result.status === "success" ? "bg-green-50 dark:bg-green-950/30" : "bg-red-50 dark:bg-red-950/30"
                    }`}
                    data-testid={`result-address-${i}`}
                  >
                    {result.status === "success" ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{result.address}</p>
                      {result.error && (
                        <p className="text-xs text-red-600 dark:text-red-400 truncate">{result.error}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter className="gap-2">
              {summary.errors > 0 && (
                <Button variant="outline" onClick={retryFailed} data-testid="button-retry-failed">
                  <RotateCcw className="w-4 h-4 mr-1" />
                  Retry Failed ({summary.errors})
                </Button>
              )}
              <Button onClick={() => handleClose(false)} data-testid="button-batch-done">
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
