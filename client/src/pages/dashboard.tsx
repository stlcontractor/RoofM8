import { useState } from "react";
import { Layout } from "@/components/layout";
import { MeasurementForm } from "@/components/measurement-form";
import { MeasurementList } from "@/components/measurement-list";
import { MeasurementDetail } from "@/components/measurement-detail";
import { useAuth } from "@/hooks/use-auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

export default function Dashboard() {
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<number | null>(null);
  const { user } = useAuth();
  
  const isSubscribed = user?.subscriptionStatus === "active";

  const handleMeasurementCreated = (id: number) => {
    setSelectedMeasurementId(id);
  };

  return (
    <Layout>
      <div className="flex flex-col gap-6 h-[calc(100vh-8rem)]">
        {!isSubscribed && user && (
          <Alert variant="destructive" className="border-2 shadow-lg shrink-0">
            <AlertCircle className="h-5 w-5" />
            <AlertTitle className="text-lg font-bold">Subscription Inactive</AlertTitle>
            <AlertDescription className="text-base">
              Automated roof measurements are restricted. Please subscribe to the <strong>Roof Measurement</strong> addon in ServiceM8 to enable this feature.
            </AlertDescription>
          </Alert>
        )}
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 flex-1 overflow-hidden">
          {/* Left Column: Actions & List */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-6 h-full overflow-hidden">
            <div className="shrink-0">
              <MeasurementForm onSuccess={handleMeasurementCreated} />
            </div>
            <div className="flex-1 min-h-[300px] overflow-hidden">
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
      </div>
    </Layout>
  );
}
