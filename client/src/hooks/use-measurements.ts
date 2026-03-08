import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type CreateMeasurementRequest } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useMeasurements() {
  return useQuery({
    queryKey: [api.measurements.list.path],
    queryFn: async () => {
      const res = await fetch(api.measurements.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch measurements");
      const data = await res.json();
      return api.measurements.list.responses[200].parse(data);
    },
  });
}

export function useMeasurement(id: number | null) {
  return useQuery({
    queryKey: [api.measurements.get.path, id],
    queryFn: async () => {
      if (!id) return null;
      const url = buildUrl(api.measurements.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch measurement");
      const data = await res.json();
      return api.measurements.get.responses[200].parse(data);
    },
    enabled: !!id,
  });
}

export function useCreateMeasurement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateMeasurementRequest) => {
      const validated = api.measurements.create.input.parse(data);
      const res = await fetch(api.measurements.create.path, {
        method: api.measurements.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = api.measurements.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to create measurement");
      }
      
      return api.measurements.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.measurements.list.path] });
      toast({
        title: "Measurement Created",
        description: "Roof measurement has been successfully generated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  });
}
