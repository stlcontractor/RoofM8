import { format } from "date-fns";
import { Building2, MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useMeasurements } from "@/hooks/use-measurements";
import { Skeleton } from "@/components/ui/skeleton";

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
    <Card className="shadow-soft border-border/50 flex flex-col h-full">
      <CardHeader className="pb-3 border-b border-border/40 py-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Recent Jobs</CardTitle>
          {measurements && measurements.length > 0 && (
            <Badge variant="secondary" className="text-[10px] font-medium">{measurements.length}</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-hidden">
        <div className="flex flex-col h-full overflow-y-auto">
          {isLoading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full rounded-lg" />
              ))}
            </div>
          ) : measurements?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground flex flex-col items-center justify-center h-full gap-2">
              <Building2 className="w-8 h-8 text-muted-foreground/20" />
              <p className="text-sm">No measurements yet</p>
              <p className="text-xs text-muted-foreground/70">Create your first measurement above</p>
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {measurements?.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelect(m.id)}
                  data-testid={`card-measurement-${m.id}`}
                  className={`w-full text-left p-3.5 cursor-pointer transition-all duration-150 hover:bg-primary/3 group ${
                    selectedId === m.id
                      ? "bg-primary/5 border-l-[3px] border-l-primary"
                      : "border-l-[3px] border-l-transparent"
                  }`}
                >
                  <div className="flex justify-between items-start mb-1.5">
                    <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground px-1.5 py-0">
                      {m.jobId || `JOB-${m.id.toString().padStart(4, '0')}`}
                    </Badge>
                    {m.createdAt && (
                      <span className="text-[10px] text-muted-foreground">
                        {format(new Date(m.createdAt), "MMM d")}
                      </span>
                    )}
                  </div>

                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                    <h4 className="font-medium text-xs leading-tight text-foreground group-hover:text-primary transition-colors line-clamp-2">
                      {m.address}
                    </h4>
                  </div>

                  <div className="mt-2">
                    <span className="text-sm font-semibold tabular-nums">
                      {m.totalSqFt.toLocaleString()} <span className="text-muted-foreground font-normal text-[10px]">sq ft</span>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
