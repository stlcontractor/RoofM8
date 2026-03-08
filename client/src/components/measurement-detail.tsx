import { Ruler, Maximize, FileImage, Briefcase, MapPin, ExternalLink, Calendar } from "lucide-react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useMeasurement } from "@/hooks/use-measurements";

export function MeasurementDetail({ id }: { id: number | null }) {
  const { data: measurement, isLoading } = useMeasurement(id);

  if (!id) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground border-2 border-dashed border-border/50 rounded-2xl bg-secondary/20">
        <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-4 text-muted-foreground shadow-sm">
          <Maximize className="w-8 h-8 opacity-50" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">No Measurement Selected</h3>
        <p className="mt-2 max-w-sm text-sm">
          Select a job from the list or create a new measurement to view detailed analytics.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <Card className="h-full shadow-soft border-border/60">
        <CardContent className="p-6 space-y-6">
          <Skeleton className="h-8 w-1/3" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!measurement) return null;

  // Assuming pitchData is stored as JSON array in the DB
  const pitchData = Array.isArray(measurement.pitchData) 
    ? measurement.pitchData 
    : [];

  return (
    <div className="flex flex-col gap-6 h-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 bg-card p-6 rounded-2xl shadow-soft border border-border/60">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Badge variant="secondary" className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider">
              <Briefcase className="w-3 h-3 mr-1.5 inline" />
              {measurement.jobId || `JOB-${measurement.id.toString().padStart(4, '0')}`}
            </Badge>
            {measurement.createdAt && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {format(new Date(measurement.createdAt), "MMM d, yyyy")}
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold flex items-start gap-2 mt-2">
            <MapPin className="w-6 h-6 text-primary shrink-0 mt-1" />
            {measurement.address}
          </h2>
        </div>
        <Button variant="outline" className="shrink-0 gap-2">
          <ExternalLink className="w-4 h-4" />
          View in ServiceM8
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1 shadow-soft border-border/60 bg-gradient-to-br from-card to-secondary/30 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl -mr-10 -mt-10" />
          <CardHeader className="pb-2 relative z-10">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Ruler className="w-4 h-4" />
              Total Roof Area
            </CardTitle>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl lg:text-5xl font-extrabold tracking-tighter text-foreground">
                {measurement.totalSqFt.toLocaleString()}
              </span>
              <span className="text-muted-foreground font-medium">sq ft</span>
            </div>
            <div className="mt-4 pt-4 border-t border-border/50">
              <p className="text-xs text-muted-foreground">
                Calculated securely via Google Solar API mapping geometry.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 shadow-soft border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
              <FileImage className="w-4 h-4" />
              Roof Geometry Diagram
            </CardTitle>
          </CardHeader>
          <CardContent>
            {measurement.diagramUrl ? (
              <div className="rounded-xl overflow-hidden border border-border bg-secondary/20 aspect-video relative group">
                <img 
                  src={measurement.diagramUrl} 
                  alt="Roof Diagram" 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                />
                <div className="absolute inset-0 ring-1 ring-inset ring-black/10 rounded-xl pointer-events-none" />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/60 bg-secondary/20 aspect-video flex flex-col items-center justify-center text-muted-foreground">
                <div className="w-16 h-16 rounded-full bg-background flex items-center justify-center mb-3 shadow-sm border border-border/50">
                  <Maximize className="w-8 h-8 text-primary/40" />
                </div>
                <p className="font-medium text-foreground">Diagram Processed</p>
                <p className="text-xs text-muted-foreground">Geometry available via API</p>
                {/* Unsplash abstract tech background as a nice fallback filler if requested, but a clean placeholder is usually better for business tools. Adding one just for visual flair if diagramUrl is missing */}
                {/* roof diagram abstract architectural model */}
                <div className="absolute inset-0 opacity-10 mix-blend-overlay">
                  <img src="https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=800&q=80" alt="background pattern" className="w-full h-full object-cover" />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-soft border-border/60 flex-1">
        <CardHeader>
          <CardTitle>Pitch Analysis</CardTitle>
          <CardDescription>Breakdown of roof facets and their respective inclines</CardDescription>
        </CardHeader>
        <CardContent>
          {pitchData.length > 0 ? (
            <div className="rounded-xl border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-secondary/50">
                  <TableRow>
                    <TableHead className="w-[100px] font-semibold">Facet</TableHead>
                    <TableHead className="font-semibold">Orientation</TableHead>
                    <TableHead className="text-right font-semibold">Pitch (Degrees)</TableHead>
                    <TableHead className="text-right font-semibold">Factor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pitchData.map((data: any, idx) => (
                    <TableRow key={idx} className="hover:bg-primary/5 transition-colors">
                      <TableCell className="font-medium">Side {idx + 1}</TableCell>
                      <TableCell>{data.side}</TableCell>
                      <TableCell className="text-right font-mono">{data.pitch}°</TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm">
                        {(1 / Math.cos(data.pitch * (Math.PI / 180))).toFixed(2)}x
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground bg-secondary/10 rounded-xl border border-dashed border-border/50">
              No specific pitch data available for this geometry.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
