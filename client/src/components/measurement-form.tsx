import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Satellite, Building2, Briefcase, Lock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCreateMeasurement } from "@/hooks/use-measurements";
import { api } from "@shared/routes";
import { useAuth } from "@/hooks/use-auth";
import { AddressAutocomplete } from "@/components/address-autocomplete";

type FormValues = z.infer<typeof api.measurements.create.input>;

export function MeasurementForm({ onSuccess }: { onSuccess?: (id: number) => void }) {
  const { mutate: createMeasurement, isPending } = useCreateMeasurement();
  const { user } = useAuth();
  const isOutOfMeasurements = user && (user.measurementsUsed ?? 0) >= (user.measurementsLimit ?? 10);

  const form = useForm<FormValues>({
    resolver: zodResolver(api.measurements.create.input),
    defaultValues: {
      address: "",
      jobId: "",
    },
  });

  const onSubmit = (data: FormValues) => {
    createMeasurement(data, {
      onSuccess: (result) => {
        form.reset();
        if (onSuccess) onSuccess(result.id);
      },
    });
  };

  return (
    <Card className="shadow-soft border-border/50 overflow-hidden relative">
      {isOutOfMeasurements && (
        <div className="absolute inset-0 z-20 bg-background/70 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center rounded-xl">
          <Lock className="w-6 h-6 text-muted-foreground mb-2" />
          <p className="text-sm font-semibold">Measurement Limit Reached</p>
          <p className="text-xs text-muted-foreground mt-1">Upgrade to continue measuring</p>
        </div>
      )}
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Satellite className="w-4 h-4 text-primary" />
          New Measurement
        </CardTitle>
        <CardDescription className="text-xs">
          Measure a property using satellite imagery.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 relative z-10">
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">Property Address</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground z-10" />
                      <AddressAutocomplete
                        placeholder="123 Main St, Springfield, IL"
                        className="pl-9 h-10 text-sm"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        name={field.name}
                        disabled={!!isOutOfMeasurements}
                        data-testid="input-address"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="jobId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs">ServiceM8 Job ID <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input 
                        placeholder="e.g. JOB-4829" 
                        className="pl-9 h-10 text-sm"
                        {...field} 
                        disabled={!!isOutOfMeasurements}
                        data-testid="input-job-id"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button 
              type="submit" 
              className="w-full h-10 text-sm font-semibold transition-all duration-200 gap-2"
              disabled={isPending || !!isOutOfMeasurements}
              data-testid="button-measure"
            >
              {isPending ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Satellite className="w-4 h-4" />
                  Measure Roof
                </>
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
