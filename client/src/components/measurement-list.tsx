import { format } from "date-fns";
import { Building2, MapPin, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMeasurements } from "@/hooks/use-measurements";
import { Skeleton } from "@/components/ui/skeleton";
import { TIER_LABELS } from "@shared/schema";
import type { PricingTier } from "@shared/schema";

const TIER_BADGE_CLASS: Record<PricingTier, string> = {
  good: "bg-green-100 text-green-700 border-green-200",
  better: "bg-blue-100 text-blue-700 border-blue-200",
  best: "bg-purple-100 text-purple-700 border-purple-200",
};

interface MeasurementListProps {
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export function MeasurementList({ selectedId, onSelect }: MeasurementListProps) {
  const { data: measurements, isLoading, error } = useMeasurements();

  if (error) {
    return (
      <Card className="border-destructive/20 bg-destructive/5">
        <CardContent className="p-6 text-sm text-destructive font-medium">
          Failed to load recent measurements.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-soft border-border/60 flex flex-col h-full">
      <CardHeader className="pb-3 border-b border-border/40">
        <CardTitle className="text-lg">Recent Jobs</CardTitle>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-hidden">
        <div className="flex flex-col h-full overflow-y-auto">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : measurements?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground flex flex-col items-center justify-center h-full gap-3">
              <Building2 className="w-10 h-10 text-muted-foreground/30" />
              <p>No measurements generated yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {measurements?.map((m) => (
                <div
                  key={m.id}
                  onClick={() => onSelect(m.id)}
                  className={`p-4 cursor-pointer transition-all duration-200 hover:bg-secondary/50 group ${
                    selectedId === m.id ? "bg-primary/5 border-l-4 border-primary" : "border-l-4 border-transparent"
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
                        {m.jobId || `JOB-${m.id.toString().padStart(4, '0')}`}
                      </Badge>
                      {m.pricingTier && (
                        <Badge className={`text-[10px] py-0 px-1.5 border ${TIER_BADGE_CLASS[m.pricingTier as PricingTier] ?? ""}`}>
                          {TIER_LABELS[m.pricingTier as PricingTier] ?? m.pricingTier}
                        </Badge>
                      )}
                    </div>
                    {m.createdAt && (
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(m.createdAt), "MMM d, yyyy")}
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <h4 className="font-medium text-sm leading-tight text-foreground group-hover:text-primary transition-colors">
                      {m.address}
                    </h4>
                  </div>
                  
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      {m.totalSqFt.toLocaleString()} <span className="text-muted-foreground font-normal text-xs">sq ft</span>
                    </span>
                    <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity">
                      <ExternalLink className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
