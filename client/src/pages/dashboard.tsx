import { useState } from "react";
import { Layout } from "@/components/layout";
import { MeasurementForm } from "@/components/measurement-form";
import { MeasurementList } from "@/components/measurement-list";
import { MeasurementDetail } from "@/components/measurement-detail";

export default function Dashboard() {
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);

  const handleMeasurementCreated = (id: number) => {
    setSelectedMeasurementId(id);
    // On mobile, we might want to scroll to details here
  };

  return (
    <Layout>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 h-[calc(100vh-8rem)]">
        
        {/* Left Column: Actions & List */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-6 h-full">
          <div className="shrink-0">
            <MeasurementForm onSuccess={handleMeasurementCreated} />
          </div>
          <div className="flex-1 min-h-[300px]">
            <MeasurementList 
              selectedId={selectedMeasurementId} 
              onSelect={setSelectedMeasurementId} 
            />
          </div>
        </div>

        {/* Right Column: Details */}
        <div className="lg:col-span-8 xl:col-span-9 h-full pb-8 lg:pb-0 overflow-y-auto pr-1">
          <MeasurementDetail id={selectedMeasurementId} />
        </div>

      </div>
    </Layout>
  );
}
