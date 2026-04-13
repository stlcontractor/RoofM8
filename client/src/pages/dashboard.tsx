import { Ruler, MapPin, TrendingUp, Satellite, FileText, ArrowRight, Layers, Clock } from "lucide-react";
import { Link } from "wouter";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMeasurements } from "@/hooks/use-measurements";
import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";

function StatsBar() {
  const { data: measurements } = useMeasurements();
  const { user } = useAuth();

  const totalMeasured = measurements?.length ?? 0;
  const totalSqFt = measurements?.reduce((sum, m) => sum + m.totalSqFt, 0) ?? 0;

  let remainingMeasurements = 0;
  if (user) {
    if (user.team) {
      remainingMeasurements = (user.team.measurementsLimit ?? 50) - (user.team.measurementsUsed ?? 0);
    } else {
      remainingMeasurements = (user.measurementsLimit ?? 10) - (user.measurementsUsed ?? 0);
    }
  }

  const stats = [
    { label: "Total Measured", value: totalMeasured.toLocaleString(), icon: Ruler, suffix: "roofs" },
    { label: "Area Covered", value: totalSqFt.toLocaleString(), icon: MapPin, suffix: "sq ft" },
    { label: "Remaining", value: remainingMeasurements.toLocaleString(), icon: TrendingUp, suffix: "left" },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="bg-card rounded-xl border border-border/50 p-4 shadow-soft animate-slide-up"
          data-testid={`stat-${stat.label.toLowerCase().replace(/\s/g, "-")}`}
        >
          <div className="flex items-center gap-2 mb-2">
            <stat.icon className="w-3.5 h-3.5 text-primary" />
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{stat.label}</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight">{stat.value}</span>
            <span className="text-xs text-muted-foreground">{stat.suffix}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function QuickActions() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Link href="/measurements">
        <Card className="border-border/50 hover:shadow-md hover:border-primary/30 transition-all duration-200 cursor-pointer group" data-testid="action-new-measurement">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition-colors">
              <Satellite className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-sm">New Measurement</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Measure a roof from satellite imagery</p>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
          </CardContent>
        </Card>
      </Link>

      <Link href="/reports">
        <Card className="border-border/50 hover:shadow-md hover:border-primary/30 transition-all duration-200 cursor-pointer group" data-testid="action-view-reports">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0 group-hover:bg-emerald-500/20 transition-colors">
              <FileText className="w-6 h-6 text-emerald-500" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-sm">View Reports</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Share and download measurement reports</p>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-emerald-500 transition-colors shrink-0" />
          </CardContent>
        </Card>
      </Link>
    </div>
  );
}

function RecentMeasurements() {
  const { data: measurements, isLoading } = useMeasurements();

  const recent = (measurements ?? [])
    .sort((a, b) => {
      const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return db - da;
    })
    .slice(0, 5);

  if (isLoading) {
    return (
      <Card className="border-border/50">
        <CardContent className="p-6">
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-muted/50 rounded-lg animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/50" data-testid="card-recent-measurements">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            Recent Measurements
          </CardTitle>
          <Link href="/measurements">
            <Button variant="ghost" size="sm" className="text-xs gap-1 text-muted-foreground hover:text-primary" data-testid="link-view-all">
              View All <ArrowRight className="w-3 h-3" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {recent.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Satellite className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No measurements yet</p>
            <p className="text-xs mt-1">Create your first measurement to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-border/30">
            {recent.map((m) => (
              <Link key={m.id} href="/measurements">
                <div
                  className="flex items-center gap-3 py-3 hover:bg-muted/30 -mx-2 px-2 rounded-lg cursor-pointer transition-colors"
                  data-testid={`recent-measurement-${m.id}`}
                >
                  <div className="w-9 h-9 rounded-lg bg-primary/8 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.address}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-muted-foreground tabular-nums">{m.totalSqFt.toLocaleString()} sq ft</span>
                      {Array.isArray(m.pitchData) && m.pitchData.length > 0 && (
                        <>
                          <span className="text-muted-foreground/40">·</span>
                          <span className="text-xs text-muted-foreground">{m.pitchData.length} faces</span>
                        </>
                      )}
                    </div>
                  </div>
                  {m.createdAt && (
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {format(new Date(m.createdAt), "MMM d")}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const firstName = user?.email?.split("@")[0] ?? "there";

  return (
    <Layout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-dashboard-greeting">
            Welcome back, {firstName}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Here's an overview of your roof measurements.</p>
        </div>

        <StatsBar />
        <QuickActions />
        <RecentMeasurements />
      </div>
    </Layout>
  );
}
