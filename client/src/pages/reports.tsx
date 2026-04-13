import { useState } from "react";
import { format } from "date-fns";
import { FileText, MapPin, Share2, Check, ExternalLink, Download, Search, Calendar } from "lucide-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useMeasurements } from "@/hooks/use-measurements";
import { useToast } from "@/hooks/use-toast";

export default function ReportsPage() {
  const { data: measurements, isLoading } = useMeasurements();
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const filtered = (measurements ?? [])
    .filter((m) => !searchQuery.trim() || m.address.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return db - da;
    });

  const handleCopyLink = (m: any) => {
    if (!m.shareToken) return;
    const url = `${window.location.origin}/report/${m.shareToken}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(m.id);
      toast({ title: "Link Copied", description: "Shareable report link copied to clipboard." });
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const handleOpenReport = (m: any) => {
    if (!m.shareToken) return;
    window.open(`/report/${m.shareToken}`, "_blank");
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight" data-testid="text-reports-title">Reports</h1>
            <p className="text-muted-foreground text-sm mt-1">View, share, and download your roof measurement reports.</p>
          </div>
          <Badge variant="secondary" className="self-start text-xs" data-testid="badge-report-count">
            {measurements?.length ?? 0} total
          </Badge>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search reports by address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-reports"
          />
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center text-muted-foreground">
              <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">
                {searchQuery ? "No matching reports found" : "No reports yet"}
              </p>
              <p className="text-xs mt-1">
                {searchQuery ? "Try a different search term" : "Create a measurement to generate your first report"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((m) => (
              <Card
                key={m.id}
                className="border-border/50 hover:shadow-md transition-all duration-200"
                data-testid={`report-card-${m.id}`}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 shrink-0">
                          {m.jobId || `JOB-${m.id.toString().padStart(4, "0")}`}
                        </Badge>
                        {m.createdAt && (
                          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(m.createdAt), "MMM d, yyyy")}
                          </span>
                        )}
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <p className="font-medium text-sm truncate" data-testid={`report-address-${m.id}`}>
                          {m.address}
                        </p>
                      </div>
                      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground tabular-nums">
                          {m.totalSqFt.toLocaleString()} sq ft
                        </span>
                        {Array.isArray(m.pitchData) && m.pitchData.length > 0 && (
                          <span>{m.pitchData.length} roof faces</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {m.shareToken && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 text-xs"
                            onClick={() => handleCopyLink(m)}
                            data-testid={`button-copy-report-${m.id}`}
                          >
                            {copiedId === m.id ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                            {copiedId === m.id ? "Copied" : "Copy Link"}
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            className="gap-1.5 text-xs"
                            onClick={() => handleOpenReport(m)}
                            data-testid={`button-view-report-${m.id}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            View
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
