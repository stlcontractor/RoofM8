import { useState } from "react";
import { Ruler, MapPin, TrendingUp, Layers } from "lucide-react";
import { Layout } from "@/components/layout";
import { MeasurementForm } from "@/components/measurement-form";
import { MeasurementList } from "@/components/measurement-list";
import { MeasurementDetail } from "@/components/measurement-detail";
import { BatchMeasureModal } from "@/components/batch-measure-modal";
import { Button } from "@/components/ui/button";
import { useMeasurements } from "@/hooks/use-measurements";
import { useAuth } from "@/hooks/use-auth";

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
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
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

export default function Dashboard() {
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const handleMeasurementCreated = (id: number) => {
    setSelectedMeasurementId(id);
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6 h-[calc(100vh-8rem)]">
        <StatsBar />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 flex-1 overflow-hidden">
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-6 h-full overflow-hidden">
            <div className="shrink-0 space-y-3">
              <MeasurementForm onSuccess={handleMeasurementCreated} />
              <Button
                variant="outline"
                className="w-full gap-2 text-sm"
                onClick={() => setBatchModalOpen(true)}
                data-testid="button-batch-measure"
              >
                <Layers className="w-4 h-4" />
                Batch Measure
              </Button>
            </div>
            <div className="flex-1 min-h-[300px] overflow-hidden">
              <MeasurementList
                selectedId={selectedMeasurementId}
                onSelect={setSelectedMeasurementId}
              />
            </div>
          </div>

          <div className="lg:col-span-8 xl:col-span-9 h-full pb-8 lg:pb-0 overflow-y-auto pr-1">
            <MeasurementDetail id={selectedMeasurementId} />
          </div>
        </div>
      </div>
      <BatchMeasureModal open={batchModalOpen} onOpenChange={setBatchModalOpen} />
    </Layout>
  );
}
