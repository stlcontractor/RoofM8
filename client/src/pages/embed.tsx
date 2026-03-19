import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Hexagon, Ruler, AlertCircle, CheckCircle, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Measurement } from "@shared/schema";

function getQueryParam(search: string, key: string): string {
  const params = new URLSearchParams(search);
  return params.get(key) ?? "";
}

export default function EmbedPage() {
  const [location] = useLocation();
  const search = window.location.search;
  const jobId = getQueryParam(search, "jobId");
  const address = getQueryParam(search, "address");
  const { user, isLoading: authLoading } = useAuth();

  const { data: measurements, isLoading: measurementsLoading } = useQuery<Measurement[]>({
    queryKey: ["/api/measurements"],
    enabled: !!user,
  });

  const existing = measurements?.find((m) => m.jobId === jobId);

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", "/api/measurements", { address, jobId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/measurements"] });
    },
  });

  if (authLoading || measurementsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground text-sm">Loading…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 bg-background">
        <div className="flex items-center gap-2 text-primary">
          <Hexagon className="w-8 h-8 fill-primary/20" />
          <span className="font-bold text-xl">RoofM8</span>
        </div>
        <p className="text-sm text-muted-foreground text-center max-w-xs">
          Sign in to your RoofM8 account to measure roofs directly from ServiceM8.
        </p>
        <Button asChild>
          <a href="/login" target="_top" className="flex items-center gap-2">
            <ExternalLink className="w-4 h-4" />
            Sign In to RoofM8
          </a>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center gap-2">
          <Hexagon className="w-6 h-6 text-primary fill-primary/20" />
          <span className="font-semibold text-foreground">RoofM8</span>
        </div>

        {address && (
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Job address:</span> {address}
          </p>
        )}

        {createMutation.isError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {(createMutation.error as Error)?.message ?? "Measurement failed. Please try again."}
            </AlertDescription>
          </Alert>
        )}

        {existing ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                Measurement Complete
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total area</span>
                <span className="font-semibold">{existing.totalSqFt.toLocaleString()} sq ft</span>
              </div>
              {existing.roofingBreakdown && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Shingle squares</span>
                    <span className="font-semibold">
                      {(existing.roofingBreakdown as { shingleSquaresWithWaste?: number }).shingleSquaresWithWaste?.toFixed(1) ?? "—"} sq
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Ridge / hip</span>
                    <span className="font-semibold">
                      {(existing.roofingBreakdown as { ridgeHipLinFt?: number }).ridgeHipLinFt?.toFixed(0) ?? "—"} lin ft
                    </span>
                  </div>
                </>
              )}
              <Button variant="outline" size="sm" asChild className="w-full mt-3">
                <a href={`/?highlight=${existing.id}`} target="_top">
                  View full report
                </a>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-start gap-3">
                <Ruler className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium">Satellite Roof Measurement</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Uses Google Solar API to calculate area, pitch, and materials from aerial imagery.
                  </p>
                </div>
              </div>
              <Button
                className="w-full"
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending || !address}
                data-testid="button-measure-roof"
              >
                {createMutation.isPending ? "Measuring…" : "Measure Roof"}
              </Button>
              {!address && (
                <p className="text-xs text-destructive text-center">No job address found.</p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
