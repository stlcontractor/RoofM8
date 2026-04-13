import { useState } from "react";
import { Layers } from "lucide-react";
import { Layout } from "@/components/layout";
import { MeasurementForm } from "@/components/measurement-form";
import { MeasurementList } from "@/components/measurement-list";
import { MeasurementDetail } from "@/components/measurement-detail";
import { BatchMeasureModal } from "@/components/batch-measure-modal";
import { Button } from "@/components/ui/button";

export default function MeasurementsPage() {
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const handleMeasurementCreated = (id: number) => {
    setSelectedMeasurementId(id);
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6 h-[calc(100vh-8rem)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 flex-1 overflow-hidden">
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 h-full overflow-hidden">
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
